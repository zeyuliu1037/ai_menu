import { callJson } from './call-json';
import { modelFor, type JsonChat } from './chat';
import { mealPlanSchema } from './schemas';
import { SLOT_LABELS } from '@/lib/constants';
import type { Category, DateKind, ExpiryStatus, MealPlan, MealSlot, Storage } from '@/lib/types';

export interface InventoryForAi {
  id: number;
  name: string;
  category: Category;
  storage: Storage;
  quantity: number | null;
  unit: string | null;
  daysLeft: number;
  dateKind: DateKind;
  status: ExpiryStatus;
}

export interface RecommendContext {
  date: string;
  slot: MealSlot;
  kcalBudget: number | null;
  inventory: InventoryForAi[];
  avoid: string;
  tastes: string;
  maxCookMinutes: number;
  recentDishes: string[];
  excludeDishes: string[];
}

export const RECOMMEND_SYSTEM_PROMPT = `你是一个家庭营养师兼厨师。根据用户冰箱里的库存，为 1 个人推荐一餐，并只输出 json。

规则：
1. 这一餐是 1 人份，包含 1 到 3 道菜，要有优质蛋白、蔬菜和主食。
2. 优先使用 status 为 best_before_passed 的食材，以及 daysLeft 小的食材（快到期的先用）。
3. 食材只能用库存里的 id（itemId 填库存 id）。需要补买的东西最多 2 样（按名称去重计算），并标记 toBuy 为 true、itemId 为 null；家里常备的东西（如油盐酱醋、葱姜蒜）写成 itemId 为 null、toBuy 为 false。
4. 冷冻（storage 为 freezer）的食材，除非能直接下锅，否则不要当餐使用，而是写进 thaw 数组，提醒用户提前解冻（给出 itemId、name、note）。
5. 严格遵守用户的忌口（avoid）、口味偏好（tastes）和最长烹饪时间（maxCookMinutes，单位分钟，每道菜的 minutes 不要超过它）。
6. 不要和 recentDishes、excludeDishes 里的菜重名。
7. 整餐的总热量尽量接近 kcalBudget（单位 kcal）；kcalBudget 为 null 时，按均衡的一人份来。
8. 食材用量的单位尽量和库存里的 unit 保持一致。
9. kcal、protein、carbs、fat 为这道菜的估算值（kcal 单位 kcal，其余单位 g），steps 是简洁的中文步骤，reason 用一两句话说明为什么这样搭配。

输出格式示例（只输出这个 json，不要多余文字）：
{"dishes":[{"name":"蒜蓉菠菜","ingredients":[{"itemId":1,"name":"菠菜","amount":300,"unit":"g","toBuy":false},{"itemId":null,"name":"蒜","amount":2,"unit":"瓣","toBuy":false}],"steps":["菠菜焯水","蒜爆香后大火快炒"],"minutes":10,"kcal":120,"protein":6,"carbs":10,"fat":6}],"reason":"菠菜明天到期，优先吃掉","thaw":[{"itemId":3,"name":"鸡腿","note":"明天晚饭用，今晚转到冷藏解冻"}]}`;

export function normalizePlan(p: MealPlan, inventoryIds: Set<number>): MealPlan {
  const dishes = p.dishes.map(d => ({
    ...d,
    ingredients: d.ingredients.map(i => ({
      ...i,
      itemId: i.itemId !== null && inventoryIds.has(i.itemId) ? i.itemId : null,
    })),
  }));
  const toBuy = new Set(dishes.flatMap(d => d.ingredients.filter(i => i.toBuy).map(i => i.name.trim())));
  if (toBuy.size > 2) throw new Error(`需要补买的食材超过 2 样：${[...toBuy].join('、')}`);
  return { ...p, dishes, thaw: p.thaw.filter(t => inventoryIds.has(t.itemId)) };
}

export async function recommendMeal(chat: JsonChat, ctx: RecommendContext): Promise<MealPlan> {
  const ids = new Set(ctx.inventory.map(i => i.id));
  const userText = [
    `日期：${ctx.date}`,
    `餐次：${SLOT_LABELS[ctx.slot]}`,
    `热量预算（kcal）：${ctx.kcalBudget ?? 'null（按均衡的一人份）'}`,
    `库存（json，id 即 itemId）：${JSON.stringify(ctx.inventory)}`,
    `忌口：${ctx.avoid || '无'}`,
    `口味偏好：${ctx.tastes || '无'}`,
    `最长烹饪时间（分钟）：${ctx.maxCookMinutes}`,
    `最近吃过的菜（不要重名）：${JSON.stringify(ctx.recentDishes)}`,
    `本次要排除的菜（不要重名）：${JSON.stringify(ctx.excludeDishes)}`,
    '请按 json 格式输出推荐。',
  ].join('\n');
  return callJson(
    chat,
    {
      model: modelFor('recommend'),
      maxTokens: 16000,
      messages: [
        { role: 'system', content: RECOMMEND_SYSTEM_PROMPT },
        { role: 'user', content: userText },
      ],
    },
    raw => normalizePlan(mealPlanSchema.parse(raw), ids),
  );
}
