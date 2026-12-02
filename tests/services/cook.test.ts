import { beforeEach, describe, expect, it } from 'vitest';
import { openDb, type Db } from '@/db';
import { createItem, getItem } from '@/db/items';
import { getPlan, insertPlan, listRecentDishNames, setPlanStatus } from '@/db/meals';
import { CookError, cookPlan } from '@/services/cook';
import { toNewItem } from '@/lib/item-input';
import type { MealPlan } from '@/lib/types';
import { base } from '../helpers';

let db: Db;
beforeEach(() => { db = openDb(':memory:'); });

const T = '2026-12-02';
const eggInput = base({ name: '鸡蛋', category: 'poultry_egg' });
const spinachInput = base({ name: '菠菜', category: 'vegetable' });
const plan: MealPlan = { dishes: [{ name: '番茄炒蛋', ingredients: [{ itemId: 1, name: '鸡蛋', amount: 2, unit: '个', toBuy: false }], steps: ['炒'], minutes: 15, kcal: 300, protein: 20, carbs: 10, fat: 18 }], reason: '鸡蛋快过期', thaw: [] };

describe('cookPlan', () => {
  it('deducts and logs', () => {
    const egg = createItem(db, toNewItem({ ...eggInput, quantity: 6, unit: '个' }));
    const spinach = createItem(db, toNewItem({ ...spinachInput, quantity: 300, unit: 'g' }));
    const p = insertPlan(db, T, 'dinner', plan);
    const meal = cookPlan(db, p.id, [{ itemId: egg.id, amount: 2, usedUp: false }, { itemId: spinach.id, amount: 300, usedUp: false }]);
    expect(getItem(db, egg.id)!.quantity).toBe(4);
    expect(getItem(db, spinach.id)!.status).toBe('used_up');
    expect(getItem(db, spinach.id)!.quantity).toBe(0);
    expect(meal).toMatchObject({ date: T, slot: 'dinner', dishNames: ['番茄炒蛋'], kcal: 300 });
    expect(getPlan(db, p.id)!.status).toBe('cooked');
    expect(listRecentDishNames(db, '2026-11-25')).toContain('番茄炒蛋');
  });
  it('usedUp with unknown quantity', () => {
    const x = createItem(db, toNewItem({ ...spinachInput, quantity: null, unit: null }));
    cookPlan(db, insertPlan(db, T, 'dinner', plan).id, [{ itemId: x.id, amount: null, usedUp: true }]);
    expect(getItem(db, x.id)!.status).toBe('used_up');
  });
  it('leaves unknown amounts/quantities and missing/inactive items alone', () => {
    const a = createItem(db, toNewItem({ ...eggInput, quantity: 6 }));
    const b = createItem(db, toNewItem({ ...spinachInput, quantity: null, unit: null }));
    const c = createItem(db, toNewItem({ ...eggInput, quantity: 3 }));
    db.prepare("UPDATE items SET status = 'discarded' WHERE id = ?").run(c.id);
    cookPlan(db, insertPlan(db, T, 'dinner', plan).id, [
      { itemId: a.id, amount: null, usedUp: false }, { itemId: b.id, amount: 2, usedUp: false },
      { itemId: c.id, amount: 1, usedUp: true }, { itemId: 9999, amount: 1, usedUp: false },
    ]);
    expect(getItem(db, a.id)!.quantity).toBe(6);
    expect(getItem(db, b.id)!.quantity).toBeNull();
    expect(getItem(db, c.id)).toMatchObject({ status: 'discarded', quantity: 3 });
  });
  it('rejects missing plan', () => {
    expect(() => cookPlan(db, 42, [])).toThrow('找不到这个推荐');
    expect(() => cookPlan(db, 42, [])).toThrow(CookError);
  });
  it('rejects an already-cooked plan', () => {
    const egg = createItem(db, toNewItem({ ...eggInput, quantity: 6 }));
    const p = insertPlan(db, T, 'dinner', plan);
    cookPlan(db, p.id, [{ itemId: egg.id, amount: 2, usedUp: false }]);
    expect(() => cookPlan(db, p.id, [{ itemId: egg.id, amount: 2, usedUp: false }])).toThrow('已经记录过了');
    expect(getItem(db, egg.id)!.quantity).toBe(4);
  });
  it('float leftovers: 1 - 0.9 is stored as 0.1', () => {
    const it1 = createItem(db, toNewItem({ ...eggInput, quantity: 1, unit: 'kg' }));
    const p = insertPlan(db, T, 'dinner', plan);
    cookPlan(db, p.id, [{ itemId: it1.id, amount: 0.9, usedUp: false }]);
    expect(getItem(db, it1.id)!.quantity).toBe(0.1);
  });
  it('float leftovers: 1.1 - 1 - 0.1 ends used_up', () => {
    const it1 = createItem(db, toNewItem({ ...eggInput, quantity: 1.1, unit: 'kg' }));
    const p1 = insertPlan(db, T, 'dinner', plan);
    cookPlan(db, p1.id, [{ itemId: it1.id, amount: 1, usedUp: false }]);
    const p2 = insertPlan(db, T, 'lunch', plan);
    cookPlan(db, p2.id, [{ itemId: it1.id, amount: 0.1, usedUp: false }]);
    expect(getItem(db, it1.id)).toMatchObject({ status: 'used_up', quantity: 0 });
  });
  it('rejects a replaced plan', () => {
    const p = insertPlan(db, T, 'dinner', plan); setPlanStatus(db, p.id, 'replaced');
    expect(() => cookPlan(db, p.id, [])).toThrow('这个推荐已经被换掉了');
  });
});
