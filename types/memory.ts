export type MemoryType = 'pattern' | 'convention' | 'preference' | 'learned_fix';

export interface MemoryEntry {
  id: string;
  agentId: string | null;
  projectId: string;
  type: MemoryType;
  key: string;
  content: string;
  context: string | null;
  confidence: number;
  usageCount: number;
  lastUsedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface CreateMemoryInput {
  agentId?: string;
  projectId: string;
  type: MemoryType;
  key: string;
  content: string;
  context?: string;
  confidence?: number;
}

export interface SearchMemoryInput {
  projectId: string;
  agentId?: string;
  type?: MemoryType;
  query: string;
  limit?: number;
}

export interface Worktree {
  id: string;
  projectId: string;
  taskId: string | null;
  agentId: string | null;
  path: string;
  branch: string;
  status: 'active' | 'merged' | 'abandoned' | 'conflict';
  createdAt: number;
  cleanedAt: number | null;
}
