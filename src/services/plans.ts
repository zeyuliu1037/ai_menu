import type { Db } from '@/db';
import { getItem, listItems } from '@/db/items';
import { getActivePlan, getPlan, insertPlan, listPlansFor, listRecentDishNames, setPlanStatus } from '@/db/meals';
import { getSettings } from '@/db/settings';
import { AiError, type JsonChat } from '@/ai/chat';
import { recommendMeal, type InventoryForAi } from '@/ai/recommend';
import { mealBudgets } from '@/lib/calories';
import { SLOT_ORDER } from '@/lib/constants';
import { addDays } from '@/lib/dates';
import { daysLeft, expiryStatus, isRecommendable } from '@/lib/expiry';
import type { MealSlot, StoredPlan, ThawTip } from '@/lib/types';

export interface PlanDeps { db: Db; chat: () => JsonChat }
export interface PlanView { slot: MealSlot; kcalBudget: number | null; plan: StoredPlan | null; notice: string | null }
export interface TodayResponse { views: PlanView[]; thawTips: ThawTip[] }

const NO_ITEMS_NOTICE = '冰箱里还没有能用的食材，先录点东西吧';
const GENERIC_NOTICE = '推荐暂时出错了，请稍后再试';

// 合并同一天同一顿正在进行的生成请求；promise 结束（成功或失败）后一定移除
const inflight = new Map<string, Promise<PlanView>>();

function inventoryFor(db: Db, today: string): InventoryForAi[] {
  return listItems(db)
    .filter(i => isRecommendable(i, today))
    .map(i => ({
      id: i.id, name: i.name, category: i.category, storage: i.storage, quantity: i.quantity, unit: i.unit,
      daysLeft: daysLeft(i, today), dateKind: i.dateKind, status: expiryStatus(i, today),
    }));
}

// 第一个 await 之前的部分都是同步的；调用方紧接着把返回的 promise 放进 inflight
async function generate(deps: PlanDeps, today: string, slot: MealSlot, old: StoredPlan | null): Promise<PlanView> {
  const { db } = deps;
  const settings = getSettings(db);
  const kcalBudget = mealBudgets(settings)[slot] ?? null;
  const fail = (notice: string): PlanView => ({ slot, kcalBudget, plan: old, notice });

  const inventory = inventoryFor(db, today);
  if (inventory.length === 0) return fail(NO_ITEMS_NOTICE);

  const recentDishes = listRecentDishNames(db, addDays(today, -7));
  const excludeDishes = listPlansFor(db, today, slot).flatMap(p => p.plan.dishes.map(x => x.name));
  try {
    const plan = await recommendMeal(deps.chat(), {
      date: today, slot, kcalBudget, inventory,
      avoid: settings.avoid, tastes: settings.tastes, maxCookMinutes: settings.maxCookMinutes,
      recentDishes, excludeDishes,
    });
    // AI 等待期间旧计划可能已被做掉：在事务里重新读取，已 cooked 就不再替换
    const result = db.transaction((): PlanView => {
      const latest = old ? getPlan(db, old.id) : null;
      if (latest?.status === 'cooked') return { slot, kcalBudget, plan: latest, notice: '这一顿已经做过了' };
      const s = insertPlan(db, today, slot, plan);
      if (latest && latest.status === 'suggested') setPlanStatus(db, latest.id, 'replaced');
      return { slot, kcalBudget, plan: s, notice: null };
    })();
    return result;
  } catch (e) {
    if (e instanceof AiError) return fail(e.message);
    console.error('推荐失败', e);
    return fail(GENERIC_NOTICE);
  }
}

// 同步完成：查缓存、启动生成、登记 inflight，中间没有 await
function startOrJoin(deps: PlanDeps, today: string, slot: MealSlot, old: StoredPlan | null): Promise<PlanView> {
  const key = `${today}:${slot}`;
  const running = inflight.get(key);
  if (running) return running;
  const p = generate(deps, today, slot, old);
  inflight.set(key, p);
  const clear = () => { if (inflight.get(key) === p) inflight.delete(key); };
  p.then(clear, clear);
  return p;
}

function thawTipsFor(db: Db, today: string): ThawTip[] {
  const seen = new Map<number, ThawTip>();
  for (const slot of SLOT_ORDER) {
    const p = getActivePlan(db, today, slot);
    if (!p) continue;
    for (const t of p.plan.thaw) if (!seen.has(t.itemId)) seen.set(t.itemId, t);
  }
  return [...seen.values()].filter(t => {
    const it = getItem(db, t.itemId);
    return it !== null && it.status === 'active' && it.storage === 'freezer';
  });
}

export async function getToday(deps: PlanDeps, today: string): Promise<TodayResponse> {
  const { db } = deps;
  const settings = getSettings(db);
  const budgets = mealBudgets(settings);
  const views: PlanView[] = [];
  for (const slot of SLOT_ORDER) {
    if (!settings.homeMeals.includes(slot)) continue;
    const running = inflight.get(`${today}:${slot}`);
    if (running) { views.push(await running); continue; }
    const plan = getActivePlan(db, today, slot);
    if (plan) { views.push({ slot, kcalBudget: budgets[slot] ?? null, plan, notice: null }); continue; }
    views.push(await startOrJoin(deps, today, slot, null));
  }
  return { views, thawTips: thawTipsFor(db, today) };
}

export async function regeneratePlan(deps: PlanDeps, today: string, slot: MealSlot): Promise<PlanView> {
  const current = getActivePlan(deps.db, today, slot);
  if (current?.status === 'cooked') throw new AiError('这一顿已经做过了');
  return startOrJoin(deps, today, slot, current);
}
