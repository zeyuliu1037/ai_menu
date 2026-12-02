import { z } from 'zod';
import { addDays } from './dates';
import { CATEGORY_EMOJI } from './constants';
import type { ItemInput, NewItem } from './types';

const CATEGORIES = ['meat', 'poultry_egg', 'seafood', 'vegetable', 'fruit', 'soy', 'dairy', 'staple', 'cooked', 'drink', 'other'] as const;

const dateStr = (msg: string) =>
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/, msg).refine(s => {
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }, msg);
const optText = z.string().trim().transform(s => (s === '' ? null : s)).nullable();

export const itemInputSchema = z.object({
  name: z.string().trim().min(1, '名称不能为空'),
  category: z.enum(CATEGORIES),
  storage: z.enum(['fridge', 'freezer', 'pantry']),
  quantity: z.number().min(0).nullable(),
  unit: optText,
  purchaseDate: dateStr('购买日期格式不对'),
  expiryDate: dateStr('到期日格式不对').nullable(),
  shelfLifeDays: z.number().int('保质天数要在 1 到 3650 之间').min(1, '保质天数要在 1 到 3650 之间').max(3650, '保质天数要在 1 到 3650 之间').nullable(),
  dateKind: z.enum(['use_by', 'best_before']),
  photo: optText.refine(v => v === null || /^[0-9a-f-]{36}\.jpg$/.test(v), '照片文件名不对'),
  emoji: z.string().max(16),
  note: optText,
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
