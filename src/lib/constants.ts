import type { Category, DateKind, MealSlot, Settings, Storage } from './types';

export const CATEGORY_LABELS: Record<Category, string> = {
  meat: '肉类',
  poultry_egg: '禽蛋',
  seafood: '海鲜水产',
  vegetable: '蔬菜',
  fruit: '水果',
  soy: '豆制品',
  dairy: '乳制品',
  staple: '主食面点',
  cooked: '熟食剩菜',
  drink: '饮品',
  other: '其他',
};

export const STORAGE_LABELS: Record<Storage, string> = {
  fridge: '冷藏',
  freezer: '冷冻',
  pantry: '常温',
};

export const SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: '早饭',
  lunch: '午饭',
  dinner: '晚饭',
};

export const DATE_KIND_LABELS: Record<DateKind, string> = {
  use_by: '保质期',
  best_before: '赏味期',
};

export const SLOT_ORDER: MealSlot[] = ['breakfast', 'lunch', 'dinner'];

export const CATEGORY_EMOJI: Record<Category, string> = {
  meat: '🥩',
  poultry_egg: '🍗',
  seafood: '🦐',
  vegetable: '🥬',
  fruit: '🍎',
  soy: '🫘',
  dairy: '🥛',
  staple: '🍞',
  cooked: '🍱',
  drink: '🧃',
  other: '📦',
};

export const UNITS = ['g', 'kg', 'ml', '个', '只', '根', '把', '盒', '袋', '瓶', '包', '块', '片', '颗', '条'];

export const DEFAULT_SETTINGS: Settings = {
  dailyKcal: null,
  homeMeals: ['dinner'],
  ratios: { breakfast: 25, lunch: 40, dinner: 35 },
  avoid: '',
  tastes: '',
  maxCookMinutes: 30,
};
