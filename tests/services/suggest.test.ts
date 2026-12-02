import { beforeEach, describe, expect, it } from 'vitest';
import { openDb, type Db } from '@/db';
import { createItem, thawItem } from '@/db/items';
import { toNewItem } from '@/lib/item-input';
import { AiError } from '@/ai/chat';
import { suggestForName } from '@/services/suggest';
import { base, fake } from '../helpers';

let db: Db;
beforeEach(() => { db = openDb(':memory:'); });

describe('suggestForName', () => {
  it('history wins', async () => {
    createItem(db, toNewItem(base({ name: '鸡胸肉', shelfLifeDays: 3 })));
    expect(await suggestForName({ db }, '鸡胸肉', 'fridge')).toMatchObject({ shelfLifeDays: 3, source: 'history' });
  });
  it('a thawed row is not used as fridge history', async () => {
    const m = createItem(db, toNewItem(base({ name: '猪肉', category: 'meat', storage: 'freezer', shelfLifeDays: 120 })));
    thawItem(db, m.id, '2026-12-02');
    expect(await suggestForName({ db }, '猪肉', 'fridge')).toMatchObject({ shelfLifeDays: 2, source: 'table' });
  });
  it('table next', async () => expect(await suggestForName({ db }, '鸡胸肉', 'fridge')).toMatchObject({ shelfLifeDays: 2, source: 'table' }));
  it('ai last', async () => {
    const { chat } = fake('{"category":"fruit","shelfLifeDays":5,"dateKind":"use_by","emoji":"🍈"}');
    expect(await suggestForName({ db, chat: () => chat }, '外星水果', 'fridge')).toMatchObject({ shelfLifeDays: 5, source: 'ai', category: 'fruit' });
  });
  it('ai failure → none', async () =>
    expect(await suggestForName({ db, chat: () => { throw new AiError('x'); } }, '外星水果', 'fridge')).toEqual({ source: 'none' }));
  it('no chat → none; blank name → none', async () => {
    expect(await suggestForName({ db }, '外星水果', 'fridge')).toEqual({ source: 'none' });
    expect(await suggestForName({ db }, '  ', 'fridge')).toEqual({ source: 'none' });
  });
  it('history ignores other storage', async () => {
    createItem(db, toNewItem(base({ name: '鸡胸肉', storage: 'freezer', shelfLifeDays: 80 })));
    expect(await suggestForName({ db }, '鸡胸肉', 'fridge')).toMatchObject({ source: 'table', shelfLifeDays: 2 });
  });
});
