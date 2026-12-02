import { z } from 'zod';
import { addDays } from './dates';
import { CATEGORY_EMOJI } from './constants';
import type { ItemInput, NewItem } from './types';

const CATEGORIES = ['meat', 'poultry_egg', 'seafood', 'vegetable', 'fruit', 'soy', 'dairy', 'staple', 'cooked', 'drink', 'other'] as const;

export const itemInputSchema = z.object({
  name: z.string().trim().min(1, '名称不能为空'),
  category: z.enum(CATEGORIES),
  storage: z.enum(['fridge', 'freezer', 'pantry']),
  quantity: z.number().min(0).nullable(),
  unit: z.string().nullable(),
  purchaseDate: z.string(),
  expiryDate: z.string().nullable(),
  shelfLifeDays: z.number().nullable(),
  dateKind: z.enum(['use_by', 'best_before']),
  photo: z.string().nullable(),
  emoji: z.string(),
  note: z.string().nullable(),
});

export function toNewItem(input: ItemInput): NewItem {
  const parsed = itemInputSchema.safeParse(input);
  if (!parsed.success) throw new Error(parsed.error.issues[0].message);
  const v = parsed.data;
  let expiryDate = v.expiryDate;
  if (!expiryDate) {
    if (v.shelfLifeDays == null) throw new Error('请填写到期日或保质天数');
    expiryDate = addDays(v.purchaseDate, v.shelfLifeDays);
  }
  return { ...v, expiryDate, emoji: v.emoji || CATEGORY_EMOJI[v.category] };
}
