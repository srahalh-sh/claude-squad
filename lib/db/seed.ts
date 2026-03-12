import { createClient, type InValue } from '@libsql/client';
import path from 'path';
import { nanoid } from 'nanoid';
import { DEFAULT_AGENTS } from '../../data/default-agents';

const DB_DIR = path.join(process.cwd(), '.claude-squad');
const DB_PATH = path.join(DB_DIR, 'data.db');

export async function seedDefaultAgents() {
  const client = createClient({ url: `file:${DB_PATH}` });

  const result = await client.execute('SELECT COUNT(*) as count FROM agents WHERE is_built_in = 1');
  const count = Number(result.rows[0]?.count ?? 0);

  if (count > 0) {
    console.log('[Seed] Default agents already exist, skipping');
    client.close();
    return;
  }

  const ts = Date.now();

  const statements = DEFAULT_AGENTS.map((agent) => ({
    sql: `INSERT INTO agents (id, name, role, description, system_prompt, avatar, color, model, capabilities, allowed_tools, mcp_servers, permission_mode, max_budget_usd, is_built_in, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`,
    args: [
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
      ts,
      ts,
    ] as InValue[],
  }));

  await client.batch(statements, 'write');
  console.log(`[Seed] Inserted ${DEFAULT_AGENTS.length} default agents`);
  client.close();
}
