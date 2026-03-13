import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import * as schema from './schema';
import path from 'path';
import fs from 'fs';

const DB_DIR = path.join(process.cwd(), '.claude-squad');
const DB_PATH = path.join(DB_DIR, 'data.db');

function ensureDbDir() {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
}

type DbInstance = ReturnType<typeof drizzle<typeof schema>>;

function createDb(): DbInstance {
  ensureDbDir();
  const client = createClient({ url: `file:${DB_PATH}` });
  return drizzle(client, { schema });
}

// Use globalThis so the singleton survives Next.js hot-module reloads in dev.
// Without this, every HMR reload creates a new libsql connection, causing slowness.
const g = globalThis as typeof globalThis & { __claudeSquadDb?: DbInstance };

export function getDb(): DbInstance {
  if (!g.__claudeSquadDb) {
    g.__claudeSquadDb = createDb();
  }
  return g.__claudeSquadDb;
}

export async function initDb(): Promise<void> {
  const { runMigrations } = await import('./migrate');
  await runMigrations();
  getDb(); // initialize singleton
}

export type AppDatabase = ReturnType<typeof getDb>;

export { schema };
