import type { Category, Storage } from './types';

export interface ShelfLifeEntry {
  names: string[];
  category: Category;
  emoji: string;
  days: Partial<Record<Storage, number>>;
}

// 家庭储存的保守天数（冷藏 / 冷冻 / 常温）
export const SHELF_LIFE_TABLE: ShelfLifeEntry[] = [
  // 肉类
  { names: ['鸡胸肉'], category: 'poultry_egg', emoji: '🍗', days: { fridge: 2, freezer: 90 } },
  { names: ['鸡腿', '鸡翅', '鸡肉'], category: 'poultry_egg', emoji: '🍗', days: { fridge: 2, freezer: 90 } },
  { names: ['猪肉', '五花肉', '里脊', '猪排骨', '排骨', '猪蹄'], category: 'meat', emoji: '🥩', days: { fridge: 2, freezer: 120 } },
  { names: ['牛肉', '牛排', '牛腩'], category: 'meat', emoji: '🥩', days: { fridge: 3, freezer: 120 } },
  { names: ['羊肉', '羊排'], category: 'meat', emoji: '🥩', days: { fridge: 3, freezer: 120 } },
  { names: ['肉末', '肉馅', '绞肉'], category: 'meat', emoji: '🥩', days: { fridge: 1, freezer: 60 } },
  { names: ['香肠', '腊肠'], category: 'meat', emoji: '🌭', days: { fridge: 14, freezer: 90 } },
  { names: ['培根'], category: 'meat', emoji: '🥓', days: { fridge: 7, freezer: 60 } },
  { names: ['火腿'], category: 'meat', emoji: '🍖', days: { fridge: 7, freezer: 60 } },
  // 禽蛋
  { names: ['鸡蛋'], category: 'poultry_egg', emoji: '🥚', days: { fridge: 30, pantry: 10 } },
  { names: ['鸭蛋', '鹌鹑蛋'], category: 'poultry_egg', emoji: '🥚', days: { fridge: 30, pantry: 10 } },
  { names: ['鸭肉', '鸭腿'], category: 'poultry_egg', emoji: '🍗', days: { fridge: 2, freezer: 90 } },
  // 海鲜
  { names: ['虾', '虾仁', '大虾'], category: 'seafood', emoji: '🦐', days: { fridge: 1, freezer: 90 } },
  { names: ['鱼', '鱼片', '鲈鱼', '带鱼', '三文鱼'], category: 'seafood', emoji: '🐟', days: { fridge: 1, freezer: 60 } },
  { names: ['蛤蜊', '花蛤', '扇贝'], category: 'seafood', emoji: '🐚', days: { fridge: 1, freezer: 30 } },
  { names: ['鱿鱼', '墨鱼'], category: 'seafood', emoji: '🦑', days: { fridge: 1, freezer: 60 } },
  // 蔬菜
  { names: ['青菜', '小白菜', '油菜', '菠菜', '生菜'], category: 'vegetable', emoji: '🥬', days: { fridge: 4 } },
  { names: ['白菜', '大白菜'], category: 'vegetable', emoji: '🥬', days: { fridge: 10, pantry: 5 } },
  { names: ['西兰花', '花菜', '菜花'], category: 'vegetable', emoji: '🥦', days: { fridge: 5 } },
  { names: ['番茄', '西红柿'], category: 'vegetable', emoji: '🍅', days: { fridge: 7, pantry: 4 } },
  { names: ['黄瓜'], category: 'vegetable', emoji: '🥒', days: { fridge: 5 } },
  { names: ['胡萝卜'], category: 'vegetable', emoji: '🥕', days: { fridge: 14, pantry: 5 } },
  { names: ['土豆', '马铃薯'], category: 'vegetable', emoji: '🥔', days: { pantry: 21, fridge: 30 } },
  { names: ['洋葱'], category: 'vegetable', emoji: '🧅', days: { pantry: 21, fridge: 30 } },
  { names: ['青椒', '彩椒', '辣椒'], category: 'vegetable', emoji: '🫑', days: { fridge: 7 } },
  { names: ['蘑菇', '香菇', '金针菇'], category: 'vegetable', emoji: '🍄', days: { fridge: 4 } },
  { names: ['茄子'], category: 'vegetable', emoji: '🍆', days: { fridge: 5 } },
  { names: ['葱', '小葱', '香葱'], category: 'vegetable', emoji: '🌱', days: { fridge: 7 } },
  { names: ['姜', '生姜'], category: 'vegetable', emoji: '🫚', days: { fridge: 14, pantry: 7 } },
  { names: ['大蒜', '蒜'], category: 'vegetable', emoji: '🧄', days: { pantry: 30, fridge: 30 } },
  // 水果
  { names: ['苹果'], category: 'fruit', emoji: '🍎', days: { fridge: 21, pantry: 7 } },
  { names: ['香蕉'], category: 'fruit', emoji: '🍌', days: { pantry: 4 } },
  { names: ['橙子', '橘子', '柑橘'], category: 'fruit', emoji: '🍊', days: { fridge: 14, pantry: 7 } },
  { names: ['葡萄'], category: 'fruit', emoji: '🍇', days: { fridge: 5 } },
  { names: ['草莓', '蓝莓'], category: 'fruit', emoji: '🍓', days: { fridge: 3 } },
  { names: ['西瓜'], category: 'fruit', emoji: '🍉', days: { fridge: 3, pantry: 5 } },
  // 豆制品
  { names: ['豆腐'], category: 'soy', emoji: '🧈', days: { fridge: 3 } },
  { names: ['豆干', '豆皮', '腐竹'], category: 'soy', emoji: '🫘', days: { fridge: 5 } },
  { names: ['豆浆'], category: 'soy', emoji: '🥛', days: { fridge: 2 } },
  // 乳制品
  { names: ['牛奶'], category: 'dairy', emoji: '🥛', days: { fridge: 5 } },
  { names: ['酸奶'], category: 'dairy', emoji: '🥛', days: { fridge: 14 } },
  { names: ['奶酪', '芝士'], category: 'dairy', emoji: '🧀', days: { fridge: 21, freezer: 90 } },
  { names: ['黄油'], category: 'dairy', emoji: '🧈', days: { fridge: 60, freezer: 180 } },
  // 主食
  { names: ['面包', '吐司'], category: 'staple', emoji: '🍞', days: { pantry: 3, fridge: 5, freezer: 30 } },
  { names: ['馒头', '包子'], category: 'staple', emoji: '🥟', days: { fridge: 3, freezer: 30 } },
  { names: ['饺子', '馄饨'], category: 'staple', emoji: '🥟', days: { fridge: 2, freezer: 90 } },
  { names: ['面条', '生面', '鲜面'], category: 'staple', emoji: '🍜', days: { fridge: 3, freezer: 30 } },
  { names: ['年糕'], category: 'staple', emoji: '🍡', days: { fridge: 7, freezer: 90 } },
  // 熟食剩菜
  { names: ['剩菜', '剩饭', '熟食'], category: 'cooked', emoji: '🍱', days: { fridge: 2, freezer: 30 } },
  // 饮品
  { names: ['果汁'], category: 'drink', emoji: '🧃', days: { fridge: 5, pantry: 180 } },
  { names: ['可乐', '汽水', '饮料'], category: 'drink', emoji: '🥤', days: { pantry: 180, fridge: 180 } },
];

function conservativeDays(e: ShelfLifeEntry): number {
  return e.days.fridge ?? Math.min(...Object.values(e.days));
}

export function lookupShelfLife(name: string): ShelfLifeEntry | null {
  const n = name.trim();
  if (!n) return null;
  const exact = SHELF_LIFE_TABLE.find((e) => e.names.includes(n));
  if (exact) return exact;
  // 最长别名优先；长度相同时取冷藏天数更短（更保守）的条目，再相同取表中靠前的
  let best: ShelfLifeEntry | null = null;
  let bestLen = 0;
  for (const e of SHELF_LIFE_TABLE) {
    for (const alias of e.names) {
      if (!n.includes(alias)) continue;
      const better =
        alias.length > bestLen ||
        (alias.length === bestLen && best !== null && conservativeDays(e) < conservativeDays(best));
      if (better) {
        best = e;
        bestLen = alias.length;
      }
    }
  }
  return best;
}

export function thawedDays(c: Category): number {
  return c === 'meat' || c === 'poultry_egg' || c === 'seafood' ? 1 : 2;
}
