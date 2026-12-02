import type { Db } from './index';
import type { CookedMeal, MealPlan, MealSlot, PlanStatus, StoredPlan } from '@/lib/types';

interface PlanRow { id: number; date: string; slot: MealSlot; plan_json: string; status: PlanStatus }
interface CookedRow {
  id: number; date: string; slot: MealSlot; plan_id: number; dish_names: string;
  kcal: number; protein: number; carbs: number; fat: number;
}

const toPlan = (r: PlanRow): StoredPlan => ({
  id: r.id, date: r.date, slot: r.slot, plan: JSON.parse(r.plan_json) as MealPlan, status: r.status,
});
const toCooked = (r: CookedRow): CookedMeal => ({
  id: r.id, date: r.date, slot: r.slot, planId: r.plan_id, dishNames: JSON.parse(r.dish_names) as string[],
  kcal: r.kcal, protein: r.protein, carbs: r.carbs, fat: r.fat,
});

export function insertPlan(db: Db, date: string, slot: MealSlot, plan: MealPlan): StoredPlan {
  const info = db
    .prepare('INSERT INTO meal_plans (date, slot, plan_json) VALUES (?, ?, ?)')
    .run(date, slot, JSON.stringify(plan));
  return getPlan(db, Number(info.lastInsertRowid))!;
}

export function getPlan(db: Db, id: number): StoredPlan | null {
  const r = db.prepare('SELECT * FROM meal_plans WHERE id = ?').get(id) as PlanRow | undefined;
  return r ? toPlan(r) : null;
}

export function getActivePlan(db: Db, date: string, slot: MealSlot): StoredPlan | null {
  const r = db
    .prepare("SELECT * FROM meal_plans WHERE date = ? AND slot = ? AND status IN ('suggested','cooked') ORDER BY id DESC LIMIT 1")
    .get(date, slot) as PlanRow | undefined;
  return r ? toPlan(r) : null;
}

export function listPlansFor(db: Db, date: string, slot: MealSlot): StoredPlan[] {
  return (db.prepare('SELECT * FROM meal_plans WHERE date = ? AND slot = ? ORDER BY id ASC').all(date, slot) as PlanRow[]).map(toPlan);
}

export function setPlanStatus(db: Db, id: number, s: PlanStatus): void {
  db.prepare('UPDATE meal_plans SET status = ? WHERE id = ?').run(s, id);
}

export function insertCooked(db: Db, c: Omit<CookedMeal, 'id'>): CookedMeal {
  const info = db
    .prepare('INSERT INTO cooked_meals (date, slot, plan_id, dish_names, kcal, protein, carbs, fat) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(c.date, c.slot, c.planId, JSON.stringify(c.dishNames), c.kcal, c.protein, c.carbs, c.fat);
  return toCooked(db.prepare('SELECT * FROM cooked_meals WHERE id = ?').get(Number(info.lastInsertRowid)) as CookedRow);
}

export function listRecentDishNames(db: Db, sinceDate: string): string[] {
  const rows = db
    .prepare('SELECT dish_names FROM cooked_meals WHERE date >= ? ORDER BY date DESC, id DESC')
    .all(sinceDate) as { dish_names: string }[];
  return [...new Set(rows.flatMap(r => JSON.parse(r.dish_names) as string[]))];
}

export function listCooked(db: Db, limit = 60): CookedMeal[] {
  return (db.prepare('SELECT * FROM cooked_meals ORDER BY date DESC, id DESC LIMIT ?').all(limit) as CookedRow[]).map(toCooked);
}
