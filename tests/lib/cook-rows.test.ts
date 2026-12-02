import { describe, it, expect } from 'vitest';
import { buildCookRows } from '@/lib/cook-rows';
import type { Dish, Item, PlanIngredient } from '@/lib/types';

const item = (id: number, over: Partial<Item> = {}): Item => ({
  id, name: '物品' + id, category: 'meat', storage: 'fridge', quantity: 500, unit: 'g',
  purchaseDate: '2026-12-01', expiryDate: '2026-12-10', shelfLifeDays: null, dateKind: 'use_by',
  photo: null, emoji: '🥩', note: null, status: 'active', thawedAt: null, ...over,
});
const ing = (itemId: number | null, amount: number | null, unit: string | null, name = '料'): PlanIngredient => ({
  itemId, name, amount, unit, toBuy: false,
});
const dish = (ingredients: PlanIngredient[]): Dish => ({
  name: '菜', ingredients, steps: [], minutes: 10, kcal: 100, protein: 1, carbs: 1, fat: 1,
});

describe('buildCookRows', () => {
  it('sums amounts across dishes when units agree (after normalizing)', () => {
    const items = new Map([[1, item(1)]]);
    const rows = buildCookRows([dish([ing(1, 100, 'g')]), dish([ing(1, 50, '克')])], (id) => items.get(id) ?? null);
    expect(rows).toEqual([
      { itemId: 1, name: '物品1', quantity: 500, unit: 'g', amount: 150, disabled: false },
    ]);
  });

  it('gives null amount when units mismatch or an amount is missing', () => {
    const items = new Map([[1, item(1)], [2, item(2, { unit: '把', quantity: 2 })]]);
    const rows = buildCookRows(
      [dish([ing(1, 100, 'g'), ing(2, 150, 'g')]), dish([ing(1, 1, '个')])],
      (id) => items.get(id) ?? null,
    );
    expect(rows.find((r) => r.itemId === 1)!.amount).toBeNull();
    expect(rows.find((r) => r.itemId === 2)!.amount).toBeNull();
    const rows2 = buildCookRows([dish([ing(1, 100, 'g'), ing(1, null, 'g')])], (id) => items.get(id) ?? null);
    expect(rows2[0].amount).toBeNull();
  });

  it('marks missing or inactive items as disabled', () => {
    const items = new Map([[1, item(1, { status: 'used_up' })]]);
    const rows = buildCookRows([dish([ing(1, 100, 'g', '鸡腿'), ing(9, 1, '个', '蛋')])], (id) => items.get(id) ?? null);
    expect(rows).toEqual([
      { itemId: 1, name: '鸡腿', quantity: null, unit: null, amount: null, disabled: true },
      { itemId: 9, name: '蛋', quantity: null, unit: null, amount: null, disabled: true },
    ]);
  });
});
