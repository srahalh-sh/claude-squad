import { getDb } from '@/lib/db';
import * as schema from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { now } from '@/lib/utils';
import { rowToTask, rowToAgent } from '@/lib/db/mappers';
import { eventBus, EVENTS } from '@/lib/events';
import { agentExecutor } from './executor';
import { worktreeManager } from '@/lib/worktree/manager';
import { githubClient } from '@/lib/github/client';
import type { KanbanColumn, Task } from '@/types/task';
import type { Agent } from '@/types/agent';
import type { ProjectInfo } from './executor';

const DEFAULT_MAX_CONCURRENT = 3;

interface QueueEntry {
  taskId: string;
  enqueuedAt: number;
}

interface RunningEntry {
  taskId: string;
  agentId: string;
  sessionId: string;
  startedAt: number;
}

class AgentOrchestrator {
  private queue: QueueEntry[] = [];
  private running = new Map<string, RunningEntry>();
  private maxConcurrent: number;

  constructor(maxConcurrent = DEFAULT_MAX_CONCURRENT) {
    this.maxConcurrent = maxConcurrent;
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  /**
   * Called when a task is moved to a new kanban column.
   * Triggers the appropriate pipeline action.
   */
  async onTaskMoved(taskId: string, newColumn: KanbanColumn): Promise<void> {
    try {
      switch (newColumn) {
        case 'in_progress':
          await this.startExecution(taskId);
          break;
        case 'in_review':
          await this.triggerReview(taskId);
          break;
        case 'done':
          await this.createPR(taskId);
          break;
        default:
          break;
      }
    } catch (error) {
      console.error(`[Orchestrator] onTaskMoved error for task ${taskId}:`, error);
    }
  }

  /**
   * Full pipeline: validate → worktree → execute.
   * Respects concurrency limits; queues if at capacity.
   */
  async startExecution(taskId: string, force = false): Promise<{ queued: boolean; started: boolean }> {
    const { task, agent, project } = await this.loadTaskContext(taskId);

    if (!task.assignedAgentId || !agent) {
      throw new Error(`Task ${taskId} has no assigned agent`);
    }

    // Already running?
    if (this.running.has(taskId) && !force) {
      return { queued: false, started: false };
    }

    // At concurrency limit → enqueue
    if (this.running.size >= this.maxConcurrent) {
      if (!this.queue.find((e) => e.taskId === taskId)) {
        this.queue.push({ taskId, enqueuedAt: now() });
      }
      return { queued: true, started: false };
    }

    // Execute
    await this.runExecution(task, agent, project);
    return { queued: false, started: true };
  }

  /**
   * Spawn QA agent to review the diff for a task.
   */
  async triggerReview(taskId: string): Promise<void> {
    const db = getDb();

    // Find QA agent
    const qaAgent = db
      .select()
      .from(schema.agents)
      .where(eq(schema.agents.role, 'qa'))
      .get();

    if (!qaAgent) {
      console.warn(`[Orchestrator] No QA agent found for task ${taskId} review`);
      return;
    }

    const { task, project } = await this.loadTaskContext(taskId);

    let diff = '';
    if (task.worktreePath) {
      try {
        diff = await worktreeManager.getWorktreeDiff(task.worktreePath);
      } catch {
        diff = '(diff unavailable)';
      }
    }

    // Build a review task-like object
    const reviewTask: Task = {
      ...task,
      title: `QA Review: ${task.title}`,
      description: `Review the following diff for task "${task.title}":\n\n\`\`\`diff\n${diff}\n\`\`\`\n\nValidate against the original acceptance criteria and report findings.`,
    };

    const reviewAgent = rowToAgent(qaAgent);

    try {
      await agentExecutor.execute(reviewTask, reviewAgent, project);
    } catch (error) {
      console.error(`[Orchestrator] Review execution failed for task ${taskId}:`, error);
    }
  }

  /**
   * Push branch and create a GitHub PR for the task.
   */
  async createPR(taskId: string): Promise<string | null> {
    const { task, project } = await this.loadTaskContext(taskId);

    if (!task.worktreeBranch || !task.worktreePath) {
      console.warn(`[Orchestrator] Task ${taskId} has no worktree branch, skipping PR creation`);
      return null;
    }

    const hasChanges = await worktreeManager.hasChanges(task.worktreePath);
    if (!hasChanges && !(await this.branchHasCommits(task.worktreePath))) {
      console.warn(`[Orchestrator] Task ${taskId} branch has no changes, skipping PR`);
      return null;
    }

    try {
      const baseBranch = await githubClient.getDefaultBranch(project.path);
      const pr = await githubClient.createPR({
        title: task.title,
        body: `## Summary\n\n${task.description ?? task.title}\n\n_Automated PR created by Claude Squad_`,
        head: task.worktreeBranch,
        base: baseBranch,
        repoPath: project.path,
      });

      const db = getDb();
      await db
        .update(schema.tasks)
        .set({
          githubPrUrl: pr.url,
          githubPrNumber: pr.number,
          status: 'done',
          column: 'done',
          completedAt: now(),
          updatedAt: now(),
        })
        .where(eq(schema.tasks.id, taskId));

      eventBus.emit(EVENTS.taskUpdate(taskId), { status: 'done', prUrl: pr.url });
      return pr.url;
    } catch (error) {
      console.error(`[Orchestrator] PR creation failed for task ${taskId}:`, error);
      return null;
    }
  }

  /**
   * Returns a snapshot of the current pending queue.
   */
  getQueue(): QueueEntry[] {
    return [...this.queue];
  }

  /**
   * Returns a snapshot of the currently running executions.
   */
  getRunning(): RunningEntry[] {
    return Array.from(this.running.values());
  }

  // -------------------------------------------------------------------------
  // Private helpers
  // -------------------------------------------------------------------------

  private async runExecution(task: Task, agent: Agent, project: ProjectInfo): Promise<void> {
    let result;
    try {
      result = await agentExecutor.execute(task, agent, project);
    } catch (error) {
      console.error(`[Orchestrator] Execution failed for task ${task.id}:`, error);
      this.drainQueue();
      return;
    }

    const entry: RunningEntry = {
      taskId: task.id,
      agentId: agent.id,
      sessionId: result.sessionId,
      startedAt: now(),
    };
    this.running.set(task.id, entry);

    // Listen for completion to free the slot and process queue
    const doneEvent = EVENTS.claudeDone(result.sessionId);
    const unsub = eventBus.on(doneEvent, () => {
      unsub();
      this.running.delete(task.id);
      this.drainQueue();
    });
  }

  private async drainQueue(): Promise<void> {
    while (this.queue.length > 0 && this.running.size < this.maxConcurrent) {
      const next = this.queue.shift();
      if (!next) break;

      try {
        const { task, agent, project } = await this.loadTaskContext(next.taskId);
        if (agent) {
          await this.runExecution(task, agent, project);
        }
      } catch (error) {
        console.error(`[Orchestrator] drainQueue error for task ${next.taskId}:`, error);
      }
    }
  }

  private async loadTaskContext(
    taskId: string
  ): Promise<{ task: Task; agent: Agent | null; project: ProjectInfo }> {
    const db = getDb();

    const taskRow = db
      .select()
      .from(schema.tasks)
      .where(eq(schema.tasks.id, taskId))
      .get();

    if (!taskRow) throw new Error(`Task ${taskId} not found`);

    const task = rowToTask(taskRow);

    const projectRow = db
      .select()
      .from(schema.projects)
      .where(eq(schema.projects.id, taskRow.projectId))
      .get();

    if (!projectRow) throw new Error(`Project ${taskRow.projectId} not found`);

    const project: ProjectInfo = {
      id: projectRow.id,
      name: projectRow.name,
      path: projectRow.path,
      githubOwner: projectRow.githubOwner,
      githubRepo: projectRow.githubRepo,
    };

    let agent: Agent | null = null;
    if (taskRow.assignedAgentId) {
      const agentRow = db
        .select()
        .from(schema.agents)
        .where(eq(schema.agents.id, taskRow.assignedAgentId))
        .get();

      if (agentRow) {
        agent = rowToAgent(agentRow);
      }
    }

    return { task, agent, project };
  }

  private async branchHasCommits(worktreePath: string): Promise<boolean> {
    try {
      const { exec } = await import('child_process');
      const { promisify } = await import('util');
      const execAsync = promisify(exec);
      const { stdout } = await execAsync('git log --oneline -1 HEAD', { cwd: worktreePath });
      return stdout.trim().length > 0;
    } catch {
      return false;
    }
  }
}

// Singleton
export const agentOrchestrator = new AgentOrchestrator();
