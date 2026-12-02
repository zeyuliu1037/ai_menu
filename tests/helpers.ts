import type { ItemInput } from '@/lib/types';

export const base = (o: Partial<ItemInput> = {}): ItemInput => ({
  name: '鸡腿',
  category: 'poultry_egg',
  storage: 'fridge',
  quantity: 2,
  unit: '个',
  purchaseDate: '2026-12-02',
  expiryDate: null,
  shelfLifeDays: 2,
  dateKind: 'use_by',
  photo: null,
  emoji: '',
  note: null,
  ...o,
});
