import type { Db } from '@/db';
import { getItem, setQuantity, setStatus } from '@/db/items';
import { getPlan, insertCooked, setPlanStatus } from '@/db/meals';
import { planTotals } from '@/lib/calories';
import type { CookedMeal, Deduction } from '@/lib/types';

export class CookError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CookError';
  }
}

export function cookPlan(db: Db, planId: number, ds: Deduction[]): CookedMeal {
  return db.transaction(() => {
    const stored = getPlan(db, planId);
    if (!stored) throw new CookError('找不到这个推荐');
    if (stored.status === 'cooked') throw new CookError('已经记录过了');
    if (stored.status === 'replaced') throw new CookError('这个推荐已经被换掉了');

    for (const d of ds) {
      const item = getItem(db, d.itemId);
      if (!item || item.status !== 'active') continue;
      if (d.usedUp) {
        setQuantity(db, item.id, 0);
        setStatus(db, item.id, 'used_up');
      } else if (d.amount !== null && item.quantity !== null) {
        const raw = item.quantity - d.amount;
        const left = raw <= 1e-6 ? 0 : Math.round(raw * 1000) / 1000;
        if (left <= 1e-6) {
          setQuantity(db, item.id, 0);
          setStatus(db, item.id, 'used_up');
        } else {
          setQuantity(db, item.id, left);
        }
      }
    }

    setPlanStatus(db, planId, 'cooked');
    const t = planTotals(stored.plan.dishes);
    return insertCooked(db, {
      date: stored.date, slot: stored.slot, planId,
      dishNames: stored.plan.dishes.map(x => x.name),
      kcal: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat,
    });
  })();
}
