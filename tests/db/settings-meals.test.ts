import { beforeEach, describe, expect, it } from 'vitest';
import { openDb, type Db } from '@/db';
import { getSettings, saveSettings, settingsSchema } from '@/db/settings';
import {
  getActivePlan, getPlan, insertCooked, insertPlan, listCooked, listPlansFor, listRecentDishNames, setPlanStatus,
} from '@/db/meals';
import { DEFAULT_SETTINGS } from '@/lib/constants';
import type { MealPlan } from '@/lib/types';

let db: Db;
beforeEach(() => { db = openDb(':memory:'); });

const T = '2026-12-02';
const plan: MealPlan = { dishes: [{ name: '番茄炒蛋', ingredients: [{ itemId: 1, name: '鸡蛋', amount: 2, unit: '个', toBuy: false }], steps: ['炒'], minutes: 15, kcal: 300, protein: 20, carbs: 10, fat: 18 }], reason: '鸡蛋快过期', thaw: [] };

describe('settings', () => {
  it('default and validation', () => {
    expect(getSettings(db)).toEqual(DEFAULT_SETTINGS);
    saveSettings(db, { ...DEFAULT_SETTINGS, dailyKcal: 1800, homeMeals: ['dinner', 'lunch'] });
    expect(getSettings(db)).toMatchObject({ dailyKcal: 1800, homeMeals: ['lunch', 'dinner'] });
    expect(() => saveSettings(db, { ...DEFAULT_SETTINGS, dailyKcal: 100 })).toThrow();
  });
  it('schema rules and fallback', () => {
    expect(settingsSchema.parse({ ...DEFAULT_SETTINGS, homeMeals: ['dinner', 'dinner', 'breakfast'], avoid: ' 香菜 ' }))
      .toMatchObject({ homeMeals: ['breakfast', 'dinner'], avoid: '香菜' });
    expect(settingsSchema.parse({ ...DEFAULT_SETTINGS, homeMeals: [] }).homeMeals).toEqual([]);
    expect(() => settingsSchema.parse({ ...DEFAULT_SETTINGS, maxCookMinutes: 4 })).toThrow();
    expect(() => settingsSchema.parse({ ...DEFAULT_SETTINGS, ratios: { breakfast: 101, lunch: 0, dinner: 0 } })).toThrow();
    db.prepare('INSERT INTO settings (id, json) VALUES (1, ?)').run('{"dailyKcal":1}');
    expect(getSettings(db)).toEqual(DEFAULT_SETTINGS);
    db.prepare('UPDATE settings SET json = ? WHERE id = 1').run('not json');
    expect(getSettings(db)).toEqual(DEFAULT_SETTINGS);
    db.prepare('UPDATE settings SET json = ? WHERE id = 1').run('{"avoid":"虾"}');
    expect(getSettings(db)).toEqual({ ...DEFAULT_SETTINGS, avoid: '虾' });
  });
});

describe('meals', () => {
  it('getActivePlan ignores replaced', () => {
    const p = insertPlan(db, T, 'dinner', plan); setPlanStatus(db, p.id, 'replaced');
    expect(getActivePlan(db, T, 'dinner')).toBeNull();
    expect(listPlansFor(db, T, 'dinner')).toHaveLength(1);
  });
  it('insert/get/active picks latest', () => {
    const a = insertPlan(db, T, 'dinner', plan);
    expect(a.status).toBe('suggested');
    expect(getPlan(db, a.id)).toEqual(a);
    expect(getPlan(db, 999)).toBeNull();
    const b = insertPlan(db, T, 'dinner', plan);
    expect(getActivePlan(db, T, 'dinner')!.id).toBe(b.id);
  });
  it('cooked log ordering and recent dishes', () => {
    const m = (date: string, names: string[]) => insertCooked(db, { date, slot: 'dinner', planId: 1, dishNames: names, kcal: 1, protein: 1, carbs: 1, fat: 1 });
    const a = m('2026-12-01', ['A', 'B']); const b = m('2026-12-02', ['B', 'C']); const c = m('2026-12-02', ['D']);
    m('2026-11-01', ['Old']);
    expect(listCooked(db).map(x => x.id)).toEqual([c.id, b.id, a.id, c.id + 1]);
    expect(listCooked(db, 2)).toHaveLength(2);
    expect(listRecentDishNames(db, '2026-12-01')).toEqual(['D', 'B', 'C', 'A']);
  });
});
