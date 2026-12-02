import { initialDeduction, normalizeUnit } from '@/lib/units';
import type { Dish, Item } from '@/lib/types';

export interface CookRow {
  itemId: number;
  name: string;
  quantity: number | null;
  unit: string | null;
  amount: number | null;
  disabled: boolean;
}

// 把所有菜里用到的库存食材按 itemId 合并成一行。
// 每条用料都有用量且单位（归一化后）一致时求和，否则用量留空让用户自己填。
export function buildCookRows(dishes: Dish[], lookup: (id: number) => Item | null): CookRow[] {
  const groups = new Map<number, { name: string; amounts: (number | null)[]; units: (string | null)[]; rawUnit: string | null }>();
  for (const d of dishes) {
    for (const ing of d.ingredients) {
      if (ing.itemId == null) continue;
      const g = groups.get(ing.itemId) ?? { name: ing.name, amounts: [], units: [], rawUnit: ing.unit };
      g.amounts.push(ing.amount);
      g.units.push(normalizeUnit(ing.unit));
      groups.set(ing.itemId, g);
    }
  }

  const rows: CookRow[] = [];
  for (const [itemId, g] of groups) {
    const item = lookup(itemId);
    if (!item || item.status !== 'active') {
      rows.push({ itemId, name: g.name, quantity: null, unit: null, amount: null, disabled: true });
      continue;
    }
    const agree = g.amounts.every((a) => a != null) && g.units.every((u) => u === g.units[0]);
    const merged = agree ? g.amounts.reduce<number>((s, a) => s + (a as number), 0) : null;
    const amount = initialDeduction({ amount: merged, unit: g.rawUnit }, item);
    rows.push({
      itemId,
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
      amount: amount == null ? null : Math.round(amount * 100) / 100,
      disabled: false,
    });
  }
  return rows;
}
