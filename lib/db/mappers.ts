import * as schema from '@/lib/db/schema';
import { parseJsonSafe } from '@/lib/utils';
import type { Task } from '@/types/task';
import type { Agent } from '@/types/agent';

export function rowToTask(row: typeof schema.tasks.$inferSelect): Task {
  return {
    id: row.id,
    projectId: row.projectId,
    title: row.title,
    description: row.description ?? null,
    status: row.status as Task['status'],
    column: row.column as Task['column'],
    priority: (row.priority ?? 'medium') as Task['priority'],
    assignedAgentId: row.assignedAgentId ?? null,
    jiraKey: row.jiraKey ?? null,
    jiraSyncedAt: row.jiraSyncedAt ?? null,
    githubPrUrl: row.githubPrUrl ?? null,
    githubPrNumber: row.githubPrNumber ?? null,
    worktreePath: row.worktreePath ?? null,
    worktreeBranch: row.worktreeBranch ?? null,
    labels: (() => { const v = parseJsonSafe<string[]>(row.labels, []); return Array.isArray(v) ? v : []; })(),
    orderIndex: row.orderIndex ?? 0,
    claudeSessionId: row.claudeSessionId ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    completedAt: row.completedAt ?? null,
  };
}

export function rowToAgent(row: typeof schema.agents.$inferSelect): Agent {
  return {
    id: row.id,
    name: row.name,
    role: row.role as Agent['role'],
    description: row.description ?? null,
    systemPrompt: row.systemPrompt,
    avatar: row.avatar ?? null,
    color: row.color ?? null,
    model: (row.model ?? 'sonnet') as Agent['model'],
    capabilities: parseJsonSafe<Agent['capabilities']>(row.capabilities, []),
    allowedTools: parseJsonSafe<string[]>(row.allowedTools, []),
    mcpServers: parseJsonSafe<Record<string, unknown>[]>(row.mcpServers, []),
    permissionMode: (row.permissionMode ?? 'dontAsk') as Agent['permissionMode'],
    maxBudgetUsd: row.maxBudgetUsd ?? null,
    isBuiltIn: row.isBuiltIn === 1,
    isActive: row.isActive === 1,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
