import { getDb } from '@/lib/db';
import * as schema from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { generateId, now } from '@/lib/utils';
import { eventBus, EVENTS } from '@/lib/events';
import { sessionManager } from '@/lib/claude/session-manager';
import { worktreeManager } from '@/lib/worktree/manager';
import { memoryStore } from '@/lib/memory/store';
import type { Task } from '@/types/task';
import type { Agent } from '@/types/agent';

export interface ExecutionResult {
  sessionId: string;
  agentSessionId: string;
  worktreePath: string;
  worktreeBranch: string;
}

export interface ProjectInfo {
  id: string;
  name: string;
  path: string;
  githubOwner?: string | null;
  githubRepo?: string | null;
}

const MODEL_MAP: Record<string, string> = {
  opus: 'claude-opus-4-5',
  sonnet: 'claude-sonnet-4-5',
  haiku: 'claude-haiku-4-5',
};

export class AgentExecutor {
  /**
   * Orchestrates the full lifecycle of a single agent executing a task.
   */
  async execute(
    task: Task,
    agent: Agent,
    project: ProjectInfo
  ): Promise<ExecutionResult> {
    const db = getDb();
    const sessionId = generateId();
    const agentSessionId = generateId();

    // 1. Create git worktree for the task
    let worktreePath: string;
    let worktreeBranch: string;

    try {
      const wt = await worktreeManager.createWorktree(
        project.path,
        agent.role,
        task.id,
        task.title
      );
      worktreePath = wt.path;
      worktreeBranch = wt.branch;
    } catch (error) {
      const msg = `Failed to create worktree: ${error}`;
      console.error(`[AgentExecutor][${task.id}]`, msg);
      await db
        .update(schema.tasks)
        .set({ status: 'failed', updatedAt: now() })
        .where(eq(schema.tasks.id, task.id));
      throw new Error(msg);
    }

    // 2. Record agent session in DB
    db.insert(schema.agentSessions)
      .values({
        id: agentSessionId,
        agentId: agent.id,
        taskId: task.id,
        claudeSessionId: sessionId,
        status: 'running',
        worktreePath,
        startedAt: now(),
      })
      .run();

    // 3. Update task with session/worktree info
    await db
      .update(schema.tasks)
      .set({
        status: 'coding',
        column: 'in_progress',
        claudeSessionId: sessionId,
        worktreePath,
        worktreeBranch,
        updatedAt: now(),
      })
      .where(eq(schema.tasks.id, task.id));

    eventBus.emit(EVENTS.taskUpdate(task.id), { status: 'coding', sessionId });

    // 4. Build context prompt
    let memories = '';
    try {
      memories = await memoryStore.getRelevantContext(
        project.id,
        agent.id,
        `${task.title} ${task.description ?? ''}`
      );
    } catch {
      // Non-fatal — proceed without memory context
    }

    const prompt = this.buildPrompt(task, agent, project, memories, worktreePath);

    // 5. Spawn Claude CLI
    const model = MODEL_MAP[agent.model] ?? MODEL_MAP.sonnet;

    try {
      sessionManager.startSession({
        agentId: agent.id,
        taskId: task.id,
        sessionId,
        systemPrompt: agent.systemPrompt,
        model,
        permissionMode: agent.permissionMode,
        worktreePath,
        allowedTools: agent.allowedTools.length > 0 ? agent.allowedTools : undefined,
        maxBudgetUsd: agent.maxBudgetUsd ?? undefined,
        prompt,
      });
    } catch (error) {
      const msg = `Failed to start Claude session: ${error}`;
      console.error(`[AgentExecutor][${task.id}]`, msg);
      await this.handleError(agentSessionId, task.id, msg);
      throw new Error(msg);
    }

    // 6. Monitor execution via event bus
    this.monitorSession(sessionId, agentSessionId, task, project, worktreePath);

    return { sessionId, agentSessionId, worktreePath, worktreeBranch };
  }

  /**
   * Constructs the full prompt sent to Claude for a task.
   */
  buildPrompt(
    task: Task,
    agent: Agent,
    project: ProjectInfo,
    memories: string,
    worktreePath: string
  ): string {
    const acceptanceCriteria = task.description
      ? this.extractAcceptanceCriteria(task.description)
      : '';

    const lines: string[] = [
      `## Task: ${task.title}`,
      '',
      task.description ? task.description : '(No description provided)',
      '',
    ];

    if (acceptanceCriteria) {
      lines.push('## Acceptance Criteria', acceptanceCriteria, '');
    }

    if (memories) {
      lines.push('## Relevant Context', memories, '');
    }

    lines.push(
      '## Working Directory',
      worktreePath,
      '',
      '## Instructions',
      'Implement the task described above. Work within the provided working directory.',
      'When you have completed your implementation, commit all changes with a descriptive commit message.',
      `Use: git add -A && git commit -m "feat: ${task.title.toLowerCase()}"`,
    );

    return lines.join('\n');
  }

  // -------------------------------------------------------------------------
  // Private helpers
  // -------------------------------------------------------------------------

  private extractAcceptanceCriteria(description: string): string {
    // Look for an "Acceptance Criteria" section in the description
    const match = description.match(/acceptance criteria[:\s]*([\s\S]+?)(?:\n##|\n---|\z)/i);
    if (match) return match[1].trim();
    return '';
  }

  private monitorSession(
    sessionId: string,
    agentSessionId: string,
    task: Task,
    project: ProjectInfo,
    worktreePath: string
  ): void {
    const doneEvent = EVENTS.claudeDone(sessionId);

    const unsubscribe = eventBus.on(doneEvent, async (data: unknown) => {
      unsubscribe();

      const result = data as { code: number | null; error?: string };

      if (result.code === 0 || result.code === null) {
        await this.handleSuccess(agentSessionId, task, project, worktreePath);
      } else {
        const msg = result.error ?? `Process exited with code ${result.code}`;
        await this.handleError(agentSessionId, task.id, msg);
      }
    });
  }

  private async handleSuccess(
    agentSessionId: string,
    task: Task,
    project: ProjectInfo,
    worktreePath: string
  ): Promise<void> {
    const db = getDb();

    try {
      // Commit any uncommitted changes
      const hasChanges = await worktreeManager.hasChanges(worktreePath);
      if (hasChanges) {
        await worktreeManager.commitChanges(
          worktreePath,
          `feat: ${task.title}`,
          'Claude Squad Agent'
        );
      }

      // Update agent session
      db.update(schema.agentSessions)
        .set({ status: 'completed', endedAt: now() })
        .where(eq(schema.agentSessions.id, agentSessionId))
        .run();

      // Update task status
      await db
        .update(schema.tasks)
        .set({ status: 'in_review', column: 'in_review', updatedAt: now() })
        .where(eq(schema.tasks.id, task.id));

      eventBus.emit(EVENTS.taskUpdate(task.id), { status: 'in_review' });

      // Store a memory about this execution
      await memoryStore.addMemory({
        agentId: task.assignedAgentId ?? undefined,
        projectId: project.id,
        type: 'learned_fix',
        key: `task:${task.id}:completed`,
        content: `Task "${task.title}" completed successfully. Changes committed to ${worktreePath}.`,
        confidence: 0.8,
      });
    } catch (error) {
      console.error(`[AgentExecutor] handleSuccess error for task ${task.id}:`, error);
    }
  }

  private async handleError(
    agentSessionId: string,
    taskId: string,
    errorMessage: string
  ): Promise<void> {
    const db = getDb();

    try {
      db.update(schema.agentSessions)
        .set({ status: 'failed', endedAt: now(), errorMessage })
        .where(eq(schema.agentSessions.id, agentSessionId))
        .run();

      await db
        .update(schema.tasks)
        .set({ status: 'failed', updatedAt: now() })
        .where(eq(schema.tasks.id, taskId));

      eventBus.emit(EVENTS.taskUpdate(taskId), { status: 'failed', error: errorMessage });
    } catch (err) {
      console.error(`[AgentExecutor] handleError DB update failed for task ${taskId}:`, err);
    }
  }
}

// Singleton
export const agentExecutor = new AgentExecutor();
