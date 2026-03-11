export type TaskStatus =
  | 'todo'
  | 'draft'
  | 'coding'
  | 'plan_review'
  | 'in_review'
  | 'merge_conflicts'
  | 'changes_requested'
  | 'done'
  | 'canceled'
  | 'failed';

export type KanbanColumn = 'todo' | 'in_progress' | 'in_review' | 'done';

export type TaskPriority = 'low' | 'medium' | 'high' | 'critical';

export const STATUS_TO_COLUMN: Record<TaskStatus, KanbanColumn> = {
  todo: 'todo',
  draft: 'todo',
  coding: 'in_progress',
  plan_review: 'in_progress',
  in_review: 'in_review',
  merge_conflicts: 'in_review',
  changes_requested: 'in_progress',
  done: 'done',
  canceled: 'done',
  failed: 'done',
};

export const COLUMN_LABELS: Record<KanbanColumn, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  in_review: 'In Review',
  done: 'Done / PR',
};

export interface Task {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  column: KanbanColumn;
  priority: TaskPriority;
  assignedAgentId: string | null;
  jiraKey: string | null;
  jiraSyncedAt: number | null;
  githubPrUrl: string | null;
  githubPrNumber: number | null;
  worktreePath: string | null;
  worktreeBranch: string | null;
  labels: string[];
  orderIndex: number;
  claudeSessionId: string | null;
  createdAt: number;
  updatedAt: number;
  completedAt: number | null;
}

export interface CreateTaskInput {
  projectId: string;
  title: string;
  description?: string;
  priority?: TaskPriority;
  assignedAgentId?: string;
  labels?: string[];
  jiraKey?: string;
}

export interface UpdateTaskInput {
  title?: string;
  description?: string;
  status?: TaskStatus;
  column?: KanbanColumn;
  priority?: TaskPriority;
  assignedAgentId?: string | null;
  labels?: string[];
  orderIndex?: number;
  jiraKey?: string;
  githubPrUrl?: string;
  githubPrNumber?: number;
  worktreePath?: string;
  worktreeBranch?: string;
  claudeSessionId?: string;
}
