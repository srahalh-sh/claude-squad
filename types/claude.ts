export type ClaudeStreamEventType =
  | 'assistant:text'
  | 'assistant:tool_use'
  | 'tool:result'
  | 'system:init'
  | 'system:error'
  | 'system:done'
  | 'system:ping';

export interface ClaudeStreamEvent {
  type: ClaudeStreamEventType;
  timestamp: number;
  data: unknown;
}

export interface ClaudeTextEvent {
  type: 'assistant:text';
  timestamp: number;
  data: { text: string };
}

export interface ClaudeToolUseEvent {
  type: 'assistant:tool_use';
  timestamp: number;
  data: {
    tool: string;
    input: Record<string, unknown>;
  };
}

export interface ClaudeToolResultEvent {
  type: 'tool:result';
  timestamp: number;
  data: {
    tool: string;
    output: string;
    isError: boolean;
  };
}

export interface ClaudeSession {
  id: string;
  agentId: string;
  taskId: string;
  claudeSessionId: string | null;
  processId: number | null;
  status: 'running' | 'completed' | 'failed' | 'stopped';
  worktreePath: string | null;
  startedAt: number;
  endedAt: number | null;
  tokensUsed: number;
  costUsd: number;
  outputLog: string | null;
  errorMessage: string | null;
}

export interface SpawnClaudeOptions {
  systemPrompt: string;
  model: string;
  allowedTools?: string[];
  permissionMode?: string;
  worktreePath?: string;
  sessionId?: string;
  mcpConfig?: Record<string, unknown>;
  maxBudgetUsd?: number;
  additionalDirs?: string[];
  appendSystemPrompt?: string;
  prompt: string;
  /** Maximum time in ms the process may run before being killed. Default: 600000 (10 min). */
  maxDurationMs?: number;
}

export interface ClaudeAuthStatus {
  isAuthenticated: boolean;
  version: string | null;
  error: string | null;
}
