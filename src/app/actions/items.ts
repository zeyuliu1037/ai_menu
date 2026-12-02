'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getDb } from '@/db';
import { createItem, getItem, searchNames, updateItem, type NameHint } from '@/db/items';
import { createDeepSeekChat } from '@/ai/chat';
import { toNewItem } from '@/lib/item-input';
import { suggestForName, type Suggestion } from '@/services/suggest';
import type { ItemInput, NewItem, Storage } from '@/lib/types';

export type ActionError = { error: string };

export async function searchNamesAction(q: string): Promise<NameHint[]> {
  if (!q || !q.trim()) return [];
  return searchNames(getDb(), q);
}

export async function suggestAction(name: string, storage: Storage): Promise<Suggestion> {
  return suggestForName({ db: getDb(), chat: () => createDeepSeekChat() }, name, storage);
}

function parse(input: ItemInput): NewItem | ActionError {
  try {
    return toNewItem(input);
  } catch (err) {
    return { error: err instanceof Error ? err.message : '保存失败，请再试一次' };
  }
}

function done(storage: Storage): never {
  revalidatePath('/fridge');
  revalidatePath('/');
  redirect('/fridge?storage=' + storage);
}

export async function createItemAction(input: ItemInput): Promise<ActionError> {
  const item = parse(input);
  if ('error' in item) return item;
  try {
    createItem(getDb(), item);
  } catch {
    return { error: '保存失败，请再试一次' };
  }
  return done(item.storage);
}

export async function updateItemAction(id: number, input: ItemInput): Promise<ActionError> {
  const item = parse(input);
  if ('error' in item) return item;
  try {
    const db = getDb();
    if (!getItem(db, id)) return { error: '找不到这个食材' };
    updateItem(db, id, item);
  } catch {
    return { error: '保存失败，请再试一次' };
  }
  return done(item.storage);
}
