export type Storage = 'fridge' | 'freezer' | 'pantry';
export type DateKind = 'use_by' | 'best_before';
export type ItemStatus = 'active' | 'used_up' | 'discarded';
export type Category = 'meat' | 'poultry_egg' | 'seafood' | 'vegetable' | 'fruit' | 'soy' | 'dairy' | 'staple' | 'cooked' | 'drink' | 'other';
export type MealSlot = 'breakfast' | 'lunch' | 'dinner';
export type ExpiryStatus = 'expired' | 'stale' | 'best_before_passed' | 'soon' | 'ok';

export interface Item {
  id: number;
  name: string;
  category: Category;
  storage: Storage;
  quantity: number | null;
  unit: string | null;
  purchaseDate: string;
  expiryDate: string;
  shelfLifeDays: number | null;
  dateKind: DateKind;
  photo: string | null;
  emoji: string;
  note: string | null;
  status: ItemStatus;
  thawedAt: string | null;
}
export type NewItem = Omit<Item, 'id' | 'status' | 'thawedAt'>;
// expiryDate 和 shelfLifeDays 至少填一个
export interface ItemInput extends Omit<NewItem, 'expiryDate'> {
  expiryDate: string | null;
}

export interface Settings {
  dailyKcal: number | null;
  homeMeals: MealSlot[];
  ratios: Record<MealSlot, number>;
  avoid: string;
  tastes: string;
  maxCookMinutes: number;
}

export interface RecognizedItem {
  name: string;
  category: Category;
  storage: Storage;
  quantity: number | null;
  unit: string | null;
  shelfLifeDays: number | null;
  printedExpiryDate: string | null;
  dateKind: DateKind;
  emoji: string;
}

// itemId=null 且 toBuy=false 表示家里常备的东西
export interface PlanIngredient {
  itemId: number | null;
  name: string;
  amount: number | null;
  unit: string | null;
  toBuy: boolean;
}
export interface Dish {
  name: string;
  ingredients: PlanIngredient[];
  steps: string[];
  minutes: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}
export interface ThawTip {
  itemId: number;
  name: string;
  note: string;
}
export interface MealPlan {
  dishes: Dish[];
  reason: string;
  thaw: ThawTip[];
}
export type PlanStatus = 'suggested' | 'cooked' | 'replaced';
export interface StoredPlan {
  id: number;
  date: string;
  slot: MealSlot;
  plan: MealPlan;
  status: PlanStatus;
}
export interface CookedMeal {
  id: number;
  date: string;
  slot: MealSlot;
  planId: number;
  dishNames: string[];
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}
export interface Deduction {
  itemId: number;
  amount: number | null;
  usedUp: boolean;
}
