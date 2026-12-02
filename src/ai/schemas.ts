import { z } from 'zod';

const CATEGORIES = ['meat', 'poultry_egg', 'seafood', 'vegetable', 'fruit', 'soy', 'dairy', 'staple', 'cooked', 'drink', 'other'] as const;
const STORAGES = ['fridge', 'freezer', 'pantry'] as const;
const DATE_KINDS = ['use_by', 'best_before'] as const;

const positiveOrNull = z.number().positive().finite().nullable().catch(null);

const recognizedItemSchema = z.object({
  name: z.string().trim().min(1),
  category: z.enum(CATEGORIES).catch('other'),
  storage: z.enum(STORAGES).catch('fridge'),
  quantity: positiveOrNull,
  unit: z.string().trim().min(1).nullable().catch(null),
  shelfLifeDays: z.number().positive().finite().transform(Math.round).nullable().catch(null),
  printedExpiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().catch(null),
  dateKind: z.enum(DATE_KINDS).catch('use_by'),
  emoji: z.string().catch(''),
});

// 名称缺失或空白的条目直接丢弃，其余字段尽量纠正
export const recognitionSchema = z.object({
  items: z.array(z.unknown()).transform(arr =>
    arr.flatMap(x => {
      const r = recognizedItemSchema.safeParse(x);
      return r.success ? [r.data] : [];
    }),
  ),
});

const nonNeg = z.number().min(0).finite();

const planIngredientSchema = z.object({
  itemId: z.number().int().nullable().catch(null),
  name: z.string().min(1),
  amount: z.number().finite().nullable().catch(null),
  unit: z.string().nullable().catch(null),
  toBuy: z.boolean().catch(false),
});

const dishSchema = z.object({
  name: z.string().min(1),
  ingredients: z.array(planIngredientSchema),
  steps: z.array(z.string().min(1)).min(1),
  minutes: nonNeg,
  kcal: nonNeg,
  protein: nonNeg,
  carbs: nonNeg,
  fat: nonNeg,
});

const thawTipSchema = z.object({
  itemId: z.number().int(),
  name: z.string(),
  note: z.string().catch(''),
});

export const mealPlanSchema = z.object({
  dishes: z.array(dishSchema).min(1).max(3),
  reason: z.string().catch(''),
  thaw: z.array(thawTipSchema).catch([]),
});

export const shelfLifeAiSchema = z.object({
  category: z.enum(CATEGORIES),
  shelfLifeDays: z.number().int().min(1).max(3650),
  dateKind: z.enum(DATE_KINDS),
  emoji: z.string(),
});
