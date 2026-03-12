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

let _db: ReturnType<typeof createDb> | null = null;

function createDb() {
  ensureDbDir();
  const client = createClient({ url: `file:${DB_PATH}` });
  return drizzle(client, { schema });
}

export function getDb() {
  if (!_db) {
    _db = createDb();
  }
  return _db;
}

export async function initDb(): Promise<void> {
  const { runMigrations } = await import('./migrate');
  await runMigrations();
  getDb(); // initialize singleton
}

export type AppDatabase = ReturnType<typeof getDb>;

export { schema };
