import type { Dish, MealSlot, Settings } from './types';

export function mealBudgets(s: Settings): Partial<Record<MealSlot, number | null>> {
  const out: Partial<Record<MealSlot, number | null>> = {};
  for (const slot of s.homeMeals) {
    out[slot] = s.dailyKcal == null ? null : Math.round((s.dailyKcal * s.ratios[slot]) / 100);
  }
  return out;
}

export function planTotals(dishes: Dish[]): { kcal: number; protein: number; carbs: number; fat: number } {
  return dishes.reduce(
    (t, d) => ({
      kcal: t.kcal + d.kcal,
      protein: t.protein + d.protein,
      carbs: t.carbs + d.carbs,
      fat: t.fat + d.fat,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}
