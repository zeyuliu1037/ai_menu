import { beforeEach, describe, expect, it } from 'vitest';
import { openDb, type Db } from '@/db';
import {
  createItem, createItems, findLatestByName, getItem, listItems, searchNames, setQuantity, setStatus, thawItem, updateItem,
} from '@/db/items';
import { toNewItem } from '@/lib/item-input';
import { CATEGORY_EMOJI } from '@/lib/constants';
import { base } from '../helpers';
import type { Storage } from '@/lib/types';

let db: Db;
beforeEach(() => { db = openDb(':memory:'); });

describe('toNewItem', () => {
  it('computes expiry, validates, fills emoji', () => {
    expect(toNewItem(base()).expiryDate).toBe('2026-12-04');
    expect(toNewItem(base({ expiryDate: '2026-12-10', shelfLifeDays: null })).expiryDate).toBe('2026-12-10');
    expect(() => toNewItem(base({ shelfLifeDays: null }))).toThrow('请填写到期日或保质天数');
    expect(() => toNewItem(base({ name: '  ' }))).toThrow('名称不能为空');
    expect(toNewItem(base()).emoji).toBe(CATEGORY_EMOJI.poultry_egg);
  });
  it('trims name and rejects negative quantity', () => {
    expect(toNewItem(base({ name: ' 鸡腿 ' })).name).toBe('鸡腿');
    expect(() => toNewItem(base({ quantity: -1 }))).toThrow();
  });
});

describe('items repo', () => {
  it('create/get roundtrip', () => {
    const a = createItem(db, toNewItem(base()));
    expect(getItem(db, a.id)).toMatchObject({ name: '鸡腿', status: 'active', quantity: 2, expiryDate: '2026-12-04', thawedAt: null });
    expect(getItem(db, 999)).toBeNull();
  });

  it('listItems filters, sorts, escapes', () => {
    createItem(db, toNewItem(base({ name: '鸡腿' })));
    createItem(db, toNewItem(base({ name: '鸡胸肉', storage: 'freezer', shelfLifeDays: 90 })));
    const c = createItem(db, toNewItem(base({ name: '菠菜', category: 'vegetable', shelfLifeDays: 1 })));
    expect(listItems(db, { storage: 'fridge' }).map(i => i.name)).toEqual(['菠菜', '鸡腿']);
    expect(listItems(db, { q: '鸡' }).map(i => i.name).sort()).toEqual(['鸡胸肉', '鸡腿'].sort());
    expect(listItems(db, { category: 'vegetable' })).toHaveLength(1);
    expect(listItems(db, { q: '%' })).toHaveLength(0);
    expect(listItems(db, { q: '_' })).toHaveLength(0);
    expect(listItems(db, { q: '  ' })).toHaveLength(3);
    setStatus(db, c.id, 'used_up');
    expect(listItems(db, { storage: 'fridge' }).map(i => i.name)).toEqual(['鸡腿']);
    expect(listItems(db, { status: 'used_up' }).map(i => i.name)).toEqual(['菠菜']);
    expect(listItems(db, { status: 'all' })).toHaveLength(3);
  });

  it('updateItem and setQuantity', () => {
    const a = createItem(db, toNewItem(base()));
    expect(updateItem(db, a.id, { name: '鸡翅', quantity: null })).toMatchObject({ name: '鸡翅', quantity: null, unit: '个' });
    setQuantity(db, a.id, 5);
    expect(getItem(db, a.id)?.quantity).toBe(5);
    expect(() => updateItem(db, 999, { name: 'x' })).toThrow('找不到这个食材');
  });

  it('thawItem', () => {
    const m = createItem(db, toNewItem(base({ name: '猪肉', category: 'meat', storage: 'freezer', shelfLifeDays: 90 })));
    expect(thawItem(db, m.id, '2026-12-02')).toMatchObject({ storage: 'fridge', expiryDate: '2026-12-03', dateKind: 'use_by', thawedAt: '2026-12-02' });
    expect(() => thawItem(db, m.id, '2026-12-02')).toThrow('只有冷冻的食材才能解冻');
    expect(() => thawItem(db, 999, '2026-12-02')).toThrow('找不到这个食材');
  });

  it('thawItem clears the freezer shelf life so history/hints skip it', () => {
    const m = createItem(db, toNewItem(base({ name: '猪肉', category: 'meat', storage: 'freezer', shelfLifeDays: 120 })));
    expect(thawItem(db, m.id, '2026-12-02').shelfLifeDays).toBeNull();
    expect(getItem(db, m.id)!.shelfLifeDays).toBeNull();
    expect(searchNames(db, '猪肉')[0].shelfLifeDays).toBeNull();
  });

  it('findLatestByName', () => {
    createItem(db, toNewItem(base({ note: 'old' })));
    const b = createItem(db, toNewItem(base({ note: 'new' })));
    setStatus(db, b.id, 'used_up');
    expect(findLatestByName(db, '鸡腿')?.note).toBe('new');
    expect(findLatestByName(db, '鸡腿', 'freezer')).toBeNull();
    expect(findLatestByName(db, '牛肉')).toBeNull();
  });

  it('searchNames distinct, recent first', () => {
    createItem(db, toNewItem(base())); createItem(db, toNewItem(base())); createItem(db, toNewItem(base({ name: '鸡胸肉' })));
    expect(searchNames(db, '鸡').map(h => h.name)).toEqual(['鸡胸肉', '鸡腿']);
    expect(searchNames(db, '鸡', 1)).toHaveLength(1);
    expect(searchNames(db, '鸡')[0]).toHaveProperty('shelfLifeDays');
  });
});

describe('createItems', () => {
  it('is all-or-nothing', () => {
    const ok = toNewItem(base());
    expect(() => createItems(db, [ok, { ...ok, storage: 'garage' as Storage }])).toThrow();
    expect(listItems(db)).toHaveLength(0);
  });
  it('inserts every row in order', () => {
    const a = toNewItem(base({ name: '鸡腿' }));
    const b = toNewItem(base({ name: '菠菜', category: 'vegetable' }));
    const out = createItems(db, [a, b]);
    expect(out.map(i => i.name)).toEqual(['鸡腿', '菠菜']);
    expect(listItems(db)).toHaveLength(2);
  });
});
