import { describe, it, expect } from 'vitest';
import { mealBudgets, planTotals } from '@/lib/calories';
import { DEFAULT_SETTINGS } from '@/lib/constants';
import type { Dish } from '@/lib/types';

describe('calories', () => {
  it('meal budgets', () => {
    const s = { ...DEFAULT_SETTINGS, dailyKcal: 1800 };
    expect(mealBudgets(s)).toEqual({ dinner: 630 });
    expect(mealBudgets({ ...s, dailyKcal: null })).toEqual({ dinner: null });
    expect(mealBudgets({ ...s, homeMeals: [] })).toEqual({});
    expect(mealBudgets({ ...s, homeMeals: ['breakfast', 'lunch', 'dinner'] })).toEqual({ breakfast: 450, lunch: 720, dinner: 630 });
  });
  it('plan totals', () => {
    const d = (kcal: number, protein: number, carbs: number, fat: number): Dish => ({ name: 'x', ingredients: [], steps: ['a'], minutes: 10, kcal, protein, carbs, fat });
    expect(planTotals([d(300, 20, 10, 5), d(350, 25, 50, 15)])).toEqual({ kcal: 650, protein: 45, carbs: 60, fat: 20 });
    expect(planTotals([])).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  });
});
