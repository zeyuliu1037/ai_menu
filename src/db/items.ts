import type { Db } from './index';
import { addDays } from '@/lib/dates';
import { thawedDays } from '@/lib/shelf-life';
import type { Category, Item, ItemStatus, NewItem, Storage } from '@/lib/types';

export type NameHint = Pick<Item, 'name' | 'category' | 'storage' | 'unit' | 'emoji' | 'shelfLifeDays' | 'dateKind'>;

interface Row {
  id: number; name: string; category: Category; storage: Storage; quantity: number | null; unit: string | null;
  purchase_date: string; expiry_date: string; shelf_life_days: number | null; date_kind: Item['dateKind'];
  photo: string | null; emoji: string; note: string | null; status: ItemStatus; thawed_at: string | null;
}

const toItem = (r: Row): Item => ({
  id: r.id, name: r.name, category: r.category, storage: r.storage, quantity: r.quantity, unit: r.unit,
  purchaseDate: r.purchase_date, expiryDate: r.expiry_date, shelfLifeDays: r.shelf_life_days, dateKind: r.date_kind,
  photo: r.photo, emoji: r.emoji, note: r.note, status: r.status, thawedAt: r.thawed_at,
});

const COLUMN: Record<keyof NewItem, string> = {
  name: 'name', category: 'category', storage: 'storage', quantity: 'quantity', unit: 'unit',
  purchaseDate: 'purchase_date', expiryDate: 'expiry_date', shelfLifeDays: 'shelf_life_days', dateKind: 'date_kind',
  photo: 'photo', emoji: 'emoji', note: 'note',
};

const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, c => '\\' + c)}%`;

export function createItem(db: Db, n: NewItem): Item {
  const cols = Object.keys(COLUMN) as (keyof NewItem)[];
  const info = db
    .prepare(`INSERT INTO items (${cols.map(c => COLUMN[c]).join(', ')}) VALUES (${cols.map(c => '@' + c).join(', ')})`)
    .run(n);
  return getItem(db, Number(info.lastInsertRowid))!;
}

export function createItems(db: Db, ns: NewItem[]): Item[] {
  return db.transaction(() => ns.map(n => createItem(db, n)))();
}

export function getItem(db: Db, id: number): Item | null {
  const r = db.prepare('SELECT * FROM items WHERE id = ?').get(id) as Row | undefined;
  return r ? toItem(r) : null;
}

export function updateItem(db: Db, id: number, patch: Partial<NewItem>): Item {
  if (!getItem(db, id)) throw new Error('找不到这个食材');
  const keys = (Object.keys(patch) as (keyof NewItem)[]).filter(k => k in COLUMN && patch[k] !== undefined);
  const sets = [...keys.map(k => `${COLUMN[k]} = @${k}`), "updated_at = datetime('now')"];
  const params: Record<string, unknown> = { id };
  for (const k of keys) params[k] = patch[k];
  db.prepare(`UPDATE items SET ${sets.join(', ')} WHERE id = @id`).run(params);
  return getItem(db, id)!;
}

export function listItems(
  db: Db,
  f: { storage?: Storage; category?: Category; q?: string; status?: ItemStatus | 'all' } = {},
): Item[] {
  const where: string[] = [];
  const params: unknown[] = [];
  const status = f.status ?? 'active';
  if (status !== 'all') { where.push('status = ?'); params.push(status); }
  if (f.storage) { where.push('storage = ?'); params.push(f.storage); }
  if (f.category) { where.push('category = ?'); params.push(f.category); }
  const q = f.q?.trim();
  if (q) { where.push("name LIKE ? ESCAPE '\\'"); params.push(likePattern(q)); }
  const sql = `SELECT * FROM items ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY expiry_date ASC, name ASC, id ASC`;
  return (db.prepare(sql).all(...params) as Row[]).map(toItem);
}

export function setStatus(db: Db, id: number, s: ItemStatus): void {
  db.prepare("UPDATE items SET status = ?, updated_at = datetime('now') WHERE id = ?").run(s, id);
}

export function setQuantity(db: Db, id: number, q: number | null): void {
  db.prepare("UPDATE items SET quantity = ?, updated_at = datetime('now') WHERE id = ?").run(q, id);
}

export function thawItem(db: Db, id: number, today: string): Item {
  const item = getItem(db, id);
  if (!item) throw new Error('找不到这个食材');
  if (item.storage !== 'freezer') throw new Error('只有冷冻的食材才能解冻');
  db.prepare(
    "UPDATE items SET storage = 'fridge', expiry_date = ?, date_kind = 'use_by', shelf_life_days = NULL, thawed_at = ?, updated_at = datetime('now') WHERE id = ?",
  ).run(addDays(today, thawedDays(item.category)), today, id);
  return getItem(db, id)!;
}

export function findLatestByName(db: Db, name: string, storage?: Storage): Item | null {
  const r = db
    .prepare(`SELECT * FROM items WHERE name = ? ${storage ? 'AND storage = ?' : ''} ORDER BY id DESC LIMIT 1`)
    .get(...(storage ? [name.trim(), storage] : [name.trim()])) as Row | undefined;
  return r ? toItem(r) : null;
}

export function searchNames(db: Db, q: string, limit = 8): NameHint[] {
  const rows = db
    .prepare(
      `SELECT * FROM items WHERE id IN (SELECT MAX(id) FROM items WHERE name LIKE ? ESCAPE '\\' GROUP BY name)
       ORDER BY id DESC LIMIT ?`,
    )
    .all(likePattern(q.trim()), limit) as Row[];
  return rows.map(toItem).map(({ name, category, storage, unit, emoji, shelfLifeDays, dateKind }) => ({
    name, category, storage, unit, emoji, shelfLifeDays, dateKind,
  }));
}
