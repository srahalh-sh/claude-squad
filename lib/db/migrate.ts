import { createClient } from '@libsql/client';
import path from 'path';
import fs from 'fs';

const DB_DIR = path.join(process.cwd(), '.claude-squad');
const DB_PATH = path.join(DB_DIR, 'data.db');

function ensureDbDir() {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
}

const MIGRATION_SQL = `
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  jira_project_key TEXT,
  jira_base_url TEXT,
  github_owner TEXT,
  github_repo TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS agents (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  description TEXT,
  system_prompt TEXT NOT NULL,
  avatar TEXT,
  color TEXT,
  model TEXT DEFAULT 'sonnet',
  capabilities TEXT DEFAULT '[]',
  allowed_tools TEXT DEFAULT '[]',
  mcp_servers TEXT DEFAULT '[]',
  permission_mode TEXT DEFAULT 'dontAsk',
  max_budget_usd REAL,
  is_built_in INTEGER DEFAULT 0,
  is_active INTEGER DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'todo',
  "column" TEXT NOT NULL DEFAULT 'todo',
  priority TEXT DEFAULT 'medium',
  assigned_agent_id TEXT REFERENCES agents(id),
  jira_key TEXT,
  jira_synced_at INTEGER,
  github_pr_url TEXT,
  github_pr_number INTEGER,
  worktree_path TEXT,
  worktree_branch TEXT,
  labels TEXT DEFAULT '[]',
  order_index INTEGER DEFAULT 0,
  claude_session_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  completed_at INTEGER
);

CREATE TABLE IF NOT EXISTS agent_sessions (
  id TEXT PRIMARY KEY,
  agent_id TEXT NOT NULL REFERENCES agents(id),
  task_id TEXT NOT NULL REFERENCES tasks(id),
  claude_session_id TEXT,
  process_id INTEGER,
  status TEXT NOT NULL DEFAULT 'running',
  worktree_path TEXT,
  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  tokens_used INTEGER DEFAULT 0,
  cost_usd REAL DEFAULT 0,
  output_log TEXT,
  error_message TEXT
);

CREATE TABLE IF NOT EXISTS chat_rooms (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  participant_ids TEXT NOT NULL DEFAULT '[]',
  task_id TEXT REFERENCES tasks(id),
  is_archived INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  chat_room_id TEXT NOT NULL REFERENCES chat_rooms(id),
  sender_id TEXT NOT NULL,
  sender_type TEXT NOT NULL,
  content TEXT NOT NULL,
  message_type TEXT DEFAULT 'text',
  metadata TEXT,
  reply_to_id TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS memory_entries (
  id TEXT PRIMARY KEY,
  agent_id TEXT REFERENCES agents(id),
  project_id TEXT NOT NULL REFERENCES projects(id),
  type TEXT NOT NULL,
  key TEXT NOT NULL,
  content TEXT NOT NULL,
  context TEXT,
  confidence REAL DEFAULT 0.5,
  usage_count INTEGER DEFAULT 0,
  last_used_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  is_encrypted INTEGER DEFAULT 0,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS worktrees (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  task_id TEXT REFERENCES tasks(id),
  agent_id TEXT REFERENCES agents(id),
  path TEXT NOT NULL,
  branch TEXT NOT NULL,
  status TEXT DEFAULT 'active',
  created_at INTEGER NOT NULL,
  cleaned_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_column ON tasks("column");
CREATE INDEX IF NOT EXISTS idx_tasks_agent ON tasks(assigned_agent_id);
CREATE INDEX IF NOT EXISTS idx_agent_sessions_agent ON agent_sessions(agent_id);
CREATE INDEX IF NOT EXISTS idx_agent_sessions_task ON agent_sessions(task_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_room ON chat_messages(chat_room_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_room_created ON chat_messages(chat_room_id, created_at);
CREATE INDEX IF NOT EXISTS idx_memory_project ON memory_entries(project_id);
CREATE INDEX IF NOT EXISTS idx_memory_agent ON memory_entries(agent_id);
CREATE INDEX IF NOT EXISTS idx_worktrees_project ON worktrees(project_id);
`;

export async function runMigrations(): Promise<void> {
  ensureDbDir();
  const client = createClient({ url: `file:${DB_PATH}` });
  const statements = MIGRATION_SQL
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0)
    .map(s => ({ sql: s + ';' }));
  await client.batch(statements, 'write');
  client.close();
  console.log('[DB] Migrations completed successfully');
}
