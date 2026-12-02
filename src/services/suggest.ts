import type { Db } from '@/db';
import { findLatestByName } from '@/db/items';
import type { JsonChat } from '@/ai/chat';
import { suggestShelfLifeAI } from '@/ai/shelf-life';
import { lookupShelfLife } from '@/lib/shelf-life';
import type { Category, DateKind, Storage } from '@/lib/types';

export interface Suggestion {
  category?: Category;
  emoji?: string;
  unit?: string | null;
  shelfLifeDays?: number;
  dateKind?: DateKind;
  source: 'history' | 'table' | 'ai' | 'none';
}

export async function suggestForName(
  deps: { db: Db; chat?: () => JsonChat },
  rawName: string,
  storage: Storage,
): Promise<Suggestion> {
  const name = rawName.trim();
  if (!name) return { source: 'none' };

  const past = findLatestByName(deps.db, name, storage);
  if (past && past.shelfLifeDays != null) {
    return {
      category: past.category, emoji: past.emoji, unit: past.unit,
      shelfLifeDays: past.shelfLifeDays, dateKind: past.dateKind, source: 'history',
    };
  }

  const entry = lookupShelfLife(name);
  const days = entry?.days[storage];
  if (entry && days != null) {
    return { category: entry.category, emoji: entry.emoji, shelfLifeDays: days, source: 'table' };
  }

  if (deps.chat) {
    try {
      const r = await suggestShelfLifeAI(deps.chat(), name, storage);
      return { category: r.category, emoji: r.emoji, shelfLifeDays: r.shelfLifeDays, dateKind: r.dateKind, source: 'ai' };
    } catch {
      return { source: 'none' };
    }
  }
  return { source: 'none' };
}
