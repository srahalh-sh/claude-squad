import Database from 'better-sqlite3';
import path from 'path';
import { nanoid } from 'nanoid';
import { DEFAULT_AGENTS } from '../../data/default-agents';

const DB_DIR = path.join(process.cwd(), '.claude-squad');
const DB_PATH = path.join(DB_DIR, 'data.db');

export function seedDefaultAgents() {
  const sqlite = new Database(DB_PATH);
  sqlite.pragma('foreign_keys = ON');

  const existing = sqlite.prepare('SELECT COUNT(*) as count FROM agents WHERE is_built_in = 1').get() as { count: number };

  if (existing.count > 0) {
    console.log('[Seed] Default agents already exist, skipping');
    sqlite.close();
    return;
  }

  const insert = sqlite.prepare(`
    INSERT INTO agents (id, name, role, description, system_prompt, avatar, color, model, capabilities, allowed_tools, mcp_servers, permission_mode, max_budget_usd, is_built_in, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)
  `);

  const now = Date.now();

  const insertAll = sqlite.transaction(() => {
    for (const agent of DEFAULT_AGENTS) {
      insert.run(
        nanoid(12),
        agent.name,
        agent.role,
        agent.description,
        agent.systemPrompt,
        agent.avatar,
        agent.color,
        agent.model,
        JSON.stringify(agent.capabilities),
        JSON.stringify(agent.allowedTools),
        '[]',
        agent.permissionMode,
        agent.maxBudgetUsd,
        now,
        now
      );
    }
  });

  insertAll();
  console.log(`[Seed] Inserted ${DEFAULT_AGENTS.length} default agents`);
  sqlite.close();
}

if (require.main === module) {
  seedDefaultAgents();
}
