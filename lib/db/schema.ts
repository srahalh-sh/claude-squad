import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';

export const projects = sqliteTable('projects', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  path: text('path').notNull(),
  jiraProjectKey: text('jira_project_key'),
  jiraBaseUrl: text('jira_base_url'),
  githubOwner: text('github_owner'),
  githubRepo: text('github_repo'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const tasks = sqliteTable('tasks', {
  id: text('id').primaryKey(),
  projectId: text('project_id').notNull().references(() => projects.id),
  title: text('title').notNull(),
  description: text('description'),
  status: text('status').notNull().default('todo'),
  column: text('column').notNull().default('todo'),
  priority: text('priority').default('medium'),
  assignedAgentId: text('assigned_agent_id').references(() => agents.id),
  jiraKey: text('jira_key'),
  jiraSyncedAt: integer('jira_synced_at'),
  githubPrUrl: text('github_pr_url'),
  githubPrNumber: integer('github_pr_number'),
  worktreePath: text('worktree_path'),
  worktreeBranch: text('worktree_branch'),
  labels: text('labels').default('[]'),
  orderIndex: integer('order_index').default(0),
  claudeSessionId: text('claude_session_id'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
  completedAt: integer('completed_at'),
});

export const agents = sqliteTable('agents', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  role: text('role').notNull(),
  description: text('description'),
  systemPrompt: text('system_prompt').notNull(),
  avatar: text('avatar'),
  color: text('color'),
  model: text('model').default('sonnet'),
  capabilities: text('capabilities').default('[]'),
  allowedTools: text('allowed_tools').default('[]'),
  mcpServers: text('mcp_servers').default('[]'),
  permissionMode: text('permission_mode').default('dontAsk'),
  maxBudgetUsd: real('max_budget_usd'),
  isBuiltIn: integer('is_built_in').default(0),
  isActive: integer('is_active').default(1),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const agentSessions = sqliteTable('agent_sessions', {
  id: text('id').primaryKey(),
  agentId: text('agent_id').notNull().references(() => agents.id),
  taskId: text('task_id').notNull().references(() => tasks.id),
  claudeSessionId: text('claude_session_id'),
  processId: integer('process_id'),
  status: text('status').notNull().default('running'),
  worktreePath: text('worktree_path'),
  startedAt: integer('started_at').notNull(),
  endedAt: integer('ended_at'),
  tokensUsed: integer('tokens_used').default(0),
  costUsd: real('cost_usd').default(0),
  outputLog: text('output_log'),
  errorMessage: text('error_message'),
});

export const chatRooms = sqliteTable('chat_rooms', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  type: text('type').notNull(),
  participantIds: text('participant_ids').notNull().default('[]'),
  taskId: text('task_id').references(() => tasks.id),
  isArchived: integer('is_archived').default(0),
  createdAt: integer('created_at').notNull(),
});

export const chatMessages = sqliteTable('chat_messages', {
  id: text('id').primaryKey(),
  chatRoomId: text('chat_room_id').notNull().references(() => chatRooms.id),
  senderId: text('sender_id').notNull(),
  senderType: text('sender_type').notNull(),
  content: text('content').notNull(),
  messageType: text('message_type').default('text'),
  metadata: text('metadata'),
  replyToId: text('reply_to_id'),
  createdAt: integer('created_at').notNull(),
});

export const memoryEntries = sqliteTable('memory_entries', {
  id: text('id').primaryKey(),
  agentId: text('agent_id').references(() => agents.id),
  projectId: text('project_id').notNull().references(() => projects.id),
  type: text('type').notNull(),
  key: text('key').notNull(),
  content: text('content').notNull(),
  context: text('context'),
  confidence: real('confidence').default(0.5),
  usageCount: integer('usage_count').default(0),
  lastUsedAt: integer('last_used_at'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  isEncrypted: integer('is_encrypted').default(0),
  updatedAt: integer('updated_at').notNull(),
});

export const worktrees = sqliteTable('worktrees', {
  id: text('id').primaryKey(),
  projectId: text('project_id').notNull().references(() => projects.id),
  taskId: text('task_id').references(() => tasks.id),
  agentId: text('agent_id').references(() => agents.id),
  path: text('path').notNull(),
  branch: text('branch').notNull(),
  status: text('status').default('active'),
  createdAt: integer('created_at').notNull(),
  cleanedAt: integer('cleaned_at'),
});
