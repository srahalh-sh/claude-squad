import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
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
  // Auto-run migrations so tables always exist (IF NOT EXISTS = idempotent)
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('./migrate').runMigrations();
  const sqlite = new Database(DB_PATH);

  // Enable WAL mode for better concurrent access
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('busy_timeout = 5000');
  sqlite.pragma('foreign_keys = ON');

  return drizzle(sqlite, { schema });
}

export function getDb() {
  if (!_db) {
    _db = createDb();
  }
  return _db;
}

export type AppDatabase = ReturnType<typeof getDb>;

export { schema };
