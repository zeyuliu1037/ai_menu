import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

export type Db = Database.Database;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  storage TEXT NOT NULL CHECK (storage IN ('fridge','freezer','pantry')),
  quantity REAL,
  unit TEXT,
  purchase_date TEXT NOT NULL,
  expiry_date TEXT NOT NULL,
  shelf_life_days INTEGER,
  date_kind TEXT NOT NULL CHECK (date_kind IN ('use_by','best_before')),
  photo TEXT,
  emoji TEXT NOT NULL DEFAULT '',
  note TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','used_up','discarded')),
  thawed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS meal_plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  slot TEXT NOT NULL,
  plan_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'suggested' CHECK (status IN ('suggested','cooked','replaced')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS cooked_meals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  slot TEXT NOT NULL,
  plan_id INTEGER NOT NULL,
  dish_names TEXT NOT NULL,
  kcal REAL NOT NULL,
  protein REAL NOT NULL,
  carbs REAL NOT NULL,
  fat REAL NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

export function openDb(file?: string): Db {
  const target = file ?? path.join(process.env.DATA_DIR ?? 'data', 'app.db');
  if (target !== ':memory:') mkdirSync(path.dirname(target), { recursive: true });
  const db = new Database(target);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA);
  return db;
}

declare global {
  // eslint-disable-next-line no-var
  var __aiMenuDb: Db | undefined;
}

export function getDb(): Db {
  globalThis.__aiMenuDb ??= openDb();
  return globalThis.__aiMenuDb;
}
