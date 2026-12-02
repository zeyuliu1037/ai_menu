'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getDb } from '@/db';
import { createItem, createItems, getItem, searchNames, setQuantity, setStatus, thawItem, updateItem, type NameHint } from '@/db/items';
import { createDeepSeekChat } from '@/ai/chat';
import { todayISO } from '@/lib/dates';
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
  } catch (err) {
    console.error(err);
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
  } catch (err) {
    console.error(err);
    return { error: '保存失败，请再试一次' };
  }
  return done(item.storage);
}

function refresh() {
  revalidatePath('/fridge');
  revalidatePath('/');
}

function checkId(id: number): ActionError | null {
  const db = getDb();
  if (!Number.isInteger(id) || id <= 0 || !getItem(db, id)) return { error: '找不到这个食材' };
  return null;
}

export async function consumeSomeAction(id: number, newQuantity: number): Promise<ActionError | void> {
  if (typeof newQuantity !== 'number' || !Number.isFinite(newQuantity) || newQuantity < 0) {
    return { error: '剩余数量不对' };
  }
  const bad = checkId(id);
  if (bad) return bad;
  try {
    const db = getDb();
    if (newQuantity <= 0) setStatus(db, id, 'used_up');
    else setQuantity(db, id, newQuantity);
  } catch (err) {
    console.error(err);
    return { error: '操作失败，请再试一次' };
  }
  refresh();
}

export async function finishItemAction(id: number): Promise<ActionError | void> {
  const bad = checkId(id);
  if (bad) return bad;
  try {
    setStatus(getDb(), id, 'used_up');
  } catch (err) {
    console.error(err);
    return { error: '操作失败，请再试一次' };
  }
  refresh();
}

export async function discardItemAction(id: number): Promise<ActionError | void> {
  const bad = checkId(id);
  if (bad) return bad;
  try {
    setStatus(getDb(), id, 'discarded');
  } catch (err) {
    console.error(err);
    return { error: '操作失败，请再试一次' };
  }
  refresh();
}

export async function thawItemAction(id: number): Promise<ActionError | void> {
  const bad = checkId(id);
  if (bad) return bad;
  try {
    thawItem(getDb(), id, todayISO());
  } catch (err) {
    console.error(err);
    return { error: err instanceof Error ? err.message : '操作失败，请再试一次' };
  }
  refresh();
}

export async function createItemsAction(inputs: ItemInput[]): Promise<ActionError> {
  if (!Array.isArray(inputs) || inputs.length === 0) return { error: '没有要入库的东西' };
  const rows: NewItem[] = [];
  for (let i = 0; i < inputs.length; i++) {
    const r = parse(inputs[i]);
    if ('error' in r) return { error: `第 ${i + 1} 项：${r.error}` };
    rows.push(r);
  }
  try {
    createItems(getDb(), rows);
  } catch (err) {
    console.error(err);
    return { error: '保存失败，请再试一次' };
  }
  revalidatePath('/fridge');
  revalidatePath('/');
  redirect('/fridge?storage=' + rows[0].storage);
}
