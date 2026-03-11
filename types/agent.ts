export type AgentRole =
  | 'team_lead'
  | 'designer'
  | 'frontend'
  | 'backend'
  | 'qa'
  | 'devops'
  | 'custom';

export type AgentModel = 'opus' | 'sonnet' | 'haiku';

export type AgentCapability =
  | 'orchestrate'
  | 'decompose'
  | 'assign'
  | 'implement'
  | 'design'
  | 'review'
  | 'test'
  | 'debug'
  | 'refactor'
  | 'document'
  | 'deploy'
  | 'communicate';

export type PermissionMode = 'default' | 'dontAsk' | 'acceptEdits' | 'plan';

export type AgentStatus = 'idle' | 'running' | 'error' | 'stopped';

export interface Agent {
  id: string;
  name: string;
  role: AgentRole;
  description: string | null;
  systemPrompt: string;
  avatar: string | null;
  color: string | null;
  model: AgentModel;
  capabilities: AgentCapability[];
  allowedTools: string[];
  mcpServers: Record<string, unknown>[];
  permissionMode: PermissionMode;
  maxBudgetUsd: number | null;
  isBuiltIn: boolean;
  isActive: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CreateAgentInput {
  name: string;
  role: AgentRole;
  description?: string;
  systemPrompt: string;
  avatar?: string;
  color?: string;
  model?: AgentModel;
  capabilities?: AgentCapability[];
  allowedTools?: string[];
  mcpServers?: Record<string, unknown>[];
  permissionMode?: PermissionMode;
  maxBudgetUsd?: number;
}

export interface UpdateAgentInput {
  name?: string;
  role?: AgentRole;
  description?: string;
  systemPrompt?: string;
  avatar?: string;
  color?: string;
  model?: AgentModel;
  capabilities?: AgentCapability[];
  allowedTools?: string[];
  mcpServers?: Record<string, unknown>[];
  permissionMode?: PermissionMode;
  maxBudgetUsd?: number;
  isActive?: boolean;
}

export const ROLE_LABELS: Record<AgentRole, string> = {
  team_lead: 'Team Lead',
  designer: 'Designer',
  frontend: 'Frontend Dev',
  backend: 'Backend Dev',
  qa: 'QA Engineer',
  devops: 'DevOps',
  custom: 'Custom',
};

export const ROLE_COLORS: Record<AgentRole, string> = {
  team_lead: '#8B5CF6',
  designer: '#EC4899',
  frontend: '#3B82F6',
  backend: '#10B981',
  qa: '#F59E0B',
  devops: '#6366F1',
  custom: '#6B7280',
};

export const ROLE_AVATARS: Record<AgentRole, string> = {
  team_lead: '👑',
  designer: '🎨',
  frontend: '⚛️',
  backend: '⚙️',
  qa: '🔍',
  devops: '🚀',
  custom: '🤖',
};
