import { getDb } from '@/lib/db';
import * as schema from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { generateId, now, slugify } from '@/lib/utils';
import { sessionManager } from '@/lib/claude/session-manager';
import { eventBus, EVENTS } from '@/lib/events';
import type { Agent } from '@/types/agent';
import type { Task, CreateTaskInput } from '@/types/task';

export interface SubTask {
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  suggestedRole?: string;
}

export interface AssignmentSuggestion {
  agentId: string;
  agentName: string;
  reason: string;
  confidence: number;
}

export interface ReviewResult {
  approved: boolean;
  findings: ReviewFinding[];
  summary: string;
}

export interface ReviewFinding {
  severity: 'critical' | 'high' | 'medium' | 'low';
  description: string;
  file?: string;
}

export class TeamLeadAgent {
  /**
   * Uses Claude (team_lead agent) to decompose an epic description into subtasks.
   */
  async decomposeEpic(
    epicDescription: string,
    projectId: string
  ): Promise<SubTask[]> {
    const teamLead = await this.getTeamLeadAgent();
    if (!teamLead) {
      // Fallback: return a single task representing the whole epic
      return [
        {
          title: 'Implement epic',
          description: epicDescription,
          priority: 'medium',
        },
      ];
    }

    const sessionId = generateId();
    const prompt = `You are breaking down an epic into actionable development subtasks.

## Epic Description
${epicDescription}

## Instructions
Decompose this epic into 3-8 concrete development tasks. For each task output a JSON array item with:
- title: short task title (max 60 chars)
- description: detailed description with acceptance criteria
- priority: one of low | medium | high | critical
- suggestedRole: one of team_lead | designer | frontend | backend | qa | devops

Output ONLY a valid JSON array, no additional text.`;

    return new Promise<SubTask[]>((resolve) => {
      let output = '';

      const streamUnsub = eventBus.on(
        EVENTS.claudeStream(sessionId),
        (event: unknown) => {
          const e = event as { type: string; data?: { text?: string } };
          if (e.type === 'text' && e.data?.text) {
            output += e.data.text;
          }
        }
      );

      const doneUnsub = eventBus.on(EVENTS.claudeDone(sessionId), () => {
        streamUnsub();
        doneUnsub();

        try {
          const jsonMatch = output.match(/\[[\s\S]*\]/);
          if (jsonMatch) {
            const tasks = JSON.parse(jsonMatch[0]) as SubTask[];
            resolve(tasks);
          } else {
            resolve([{ title: 'Implement epic', description: epicDescription, priority: 'medium' }]);
          }
        } catch {
          resolve([{ title: 'Implement epic', description: epicDescription, priority: 'medium' }]);
        }
      });

      try {
        sessionManager.startSession({
          agentId: teamLead.id,
          taskId: 'epic-decompose',
          sessionId,
          systemPrompt: teamLead.systemPrompt,
          model: 'claude-opus-4-5',
          permissionMode: 'dontAsk',
          allowedTools: [],
          prompt,
        });
      } catch {
        streamUnsub();
        doneUnsub();
        resolve([{ title: 'Implement epic', description: epicDescription, priority: 'medium' }]);
      }
    });
  }

  /**
   * Suggests the best agent for a task based on role, capabilities, and workload.
   */
  async suggestAssignment(
    task: Task,
    availableAgents: Agent[]
  ): Promise<AssignmentSuggestion | null> {
    if (availableAgents.length === 0) return null;

    const db = getDb();

    // Score each agent based on role match and current workload
    const scores: Array<{ agent: Agent; score: number; reason: string }> = [];

    for (const agent of availableAgents) {
      let score = 0;
      const reasons: string[] = [];

      // Role-based scoring
      const roleScore = this.roleTaskScore(agent.role, task);
      score += roleScore;
      if (roleScore > 0) reasons.push(`role match (${agent.role})`);

      // Capability matching
      const capScore = this.capabilityScore(agent.capabilities, task);
      score += capScore;
      if (capScore > 0) reasons.push(`capability match`);

      // Workload penalty: count active tasks
      const allAgentTasks = await db
        .select()
        .from(schema.tasks)
        .where(eq(schema.tasks.assignedAgentId, agent.id));
      const activeTasks = allAgentTasks.filter((t) => t.column === 'in_progress');
      const workloadPenalty = activeTasks.length * 10;
      score -= workloadPenalty;
      if (workloadPenalty > 0) reasons.push(`${activeTasks.length} active task(s)`);

      scores.push({
        agent,
        score,
        reason: reasons.join(', ') || 'general assignment',
      });
    }

    scores.sort((a, b) => b.score - a.score);
    const best = scores[0];
    if (!best) return null;

    const maxScore = Math.max(...scores.map((s) => s.score));
    const confidence = maxScore <= 0 ? 0.5 : Math.min(1, best.score / (maxScore + 1));

    return {
      agentId: best.agent.id,
      agentName: best.agent.name,
      reason: best.reason,
      confidence,
    };
  }

  /**
   * Reviews completed work (diff) before PR creation.
   */
  async reviewWork(task: Task, diff: string): Promise<ReviewResult> {
    const teamLead = await this.getTeamLeadAgent();
    if (!teamLead) {
      return {
        approved: true,
        findings: [],
        summary: 'Auto-approved (no Team Lead agent available)',
      };
    }

    const sessionId = generateId();
    const prompt = `Review the following code diff for the task "${task.title}".

## Task Description
${task.description ?? '(none)'}

## Diff
\`\`\`diff
${diff}
\`\`\`

## Instructions
Review the diff and output a JSON object with:
- approved: boolean
- summary: one-sentence summary
- findings: array of { severity: critical|high|medium|low, description: string, file?: string }

Output ONLY valid JSON, no additional text.`;

    return new Promise<ReviewResult>((resolve) => {
      let output = '';

      const streamUnsub = eventBus.on(
        EVENTS.claudeStream(sessionId),
        (event: unknown) => {
          const e = event as { type: string; data?: { text?: string } };
          if (e.type === 'text' && e.data?.text) {
            output += e.data.text;
          }
        }
      );

      const doneUnsub = eventBus.on(EVENTS.claudeDone(sessionId), () => {
        streamUnsub();
        doneUnsub();

        try {
          const jsonMatch = output.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const result = JSON.parse(jsonMatch[0]) as ReviewResult;
            resolve(result);
          } else {
            resolve({ approved: true, findings: [], summary: 'Review output could not be parsed' });
          }
        } catch {
          resolve({ approved: true, findings: [], summary: 'Review parsing error' });
        }
      });

      try {
        sessionManager.startSession({
          agentId: teamLead.id,
          taskId: task.id,
          sessionId,
          systemPrompt: teamLead.systemPrompt,
          model: 'claude-opus-4-5',
          permissionMode: 'dontAsk',
          allowedTools: [],
          prompt,
        });
      } catch {
        streamUnsub();
        doneUnsub();
        resolve({ approved: true, findings: [], summary: 'Session start failed' });
      }
    });
  }

  // -------------------------------------------------------------------------
  // Private helpers
  // -------------------------------------------------------------------------

  private async getTeamLeadAgent(): Promise<typeof schema.agents.$inferSelect | null> {
    const db = getDb();
    const [row] = await db
      .select()
      .from(schema.agents)
      .where(eq(schema.agents.role, 'team_lead'));
    return row ?? null;
  }

  private roleTaskScore(role: string, task: Task): number {
    const title = task.title.toLowerCase();
    const desc = (task.description ?? '').toLowerCase();
    const text = `${title} ${desc}`;

    const roleKeywords: Record<string, string[]> = {
      frontend: ['ui', 'component', 'page', 'layout', 'style', 'css', 'react', 'hook'],
      designer: ['design', 'ux', 'visual', 'figma', 'accessibility', 'a11y', 'color'],
      backend: ['api', 'database', 'schema', 'endpoint', 'server', 'auth', 'migration'],
      qa: ['test', 'spec', 'coverage', 'bug', 'fix', 'review', 'validate'],
      devops: ['deploy', 'ci', 'cd', 'pipeline', 'docker', 'infra', 'config'],
      team_lead: ['architect', 'plan', 'decompose', 'epic', 'coordinate'],
    };

    const keywords = roleKeywords[role] ?? [];
    const matches = keywords.filter((kw) => text.includes(kw)).length;
    return matches * 15;
  }

  private capabilityScore(capabilities: string[], task: Task): number {
    const taskText = `${task.title} ${task.description ?? ''}`.toLowerCase();
    const capKeywords: Record<string, string[]> = {
      implement: ['implement', 'create', 'add', 'build'],
      design: ['design', 'layout', 'visual'],
      test: ['test', 'spec', 'coverage'],
      review: ['review', 'check', 'validate'],
      debug: ['debug', 'fix', 'bug'],
      refactor: ['refactor', 'clean', 'improve'],
    };

    let score = 0;
    for (const cap of capabilities) {
      const keywords = capKeywords[cap] ?? [];
      if (keywords.some((kw) => taskText.includes(kw))) score += 10;
    }
    return score;
  }
}

// Singleton
export const teamLeadAgent = new TeamLeadAgent();
