import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openDb, type Db } from '@/db';
import { createItem, setStatus, thawItem } from '@/db/items';
import { getPlan, listPlansFor } from '@/db/meals';
import { saveSettings } from '@/db/settings';
import { cookPlan } from '@/services/cook';
import { AiError } from '@/ai/chat';
import { DEFAULT_SETTINGS } from '@/lib/constants';
import { toNewItem } from '@/lib/item-input';
import { getToday, regeneratePlan, type PlanDeps } from '@/services/plans';
import { base, fake } from '../helpers';

const T = '2026-12-02';
const expired = base({ name: '牛奶', category: 'dairy', expiryDate: '2026-12-01', shelfLifeDays: null, dateKind: 'use_by' });
const spinach = base({ name: '菠菜', category: 'vegetable', shelfLifeDays: 3 });
const frozenShrimp = base({ name: '虾仁', category: 'seafood', storage: 'freezer', shelfLifeDays: 90, dateKind: 'best_before' });

const planJson = (id: number, thaw: unknown[] = []) => JSON.stringify({
  dishes: [{ name: '蒜蓉菠菜', ingredients: [{ itemId: id, name: '菠菜', amount: 300, unit: 'g', toBuy: false }], steps: ['炒'], minutes: 10, kcal: 120, protein: 6, carbs: 10, fat: 6 }],
  reason: '菠菜先吃', thaw,
});

let db: Db;
let f: ReturnType<typeof fake>;
let factoryCalls: number;
const made = () => factoryCalls;
const depsWith = (x: ReturnType<typeof fake>): PlanDeps => ({ db, chat: () => { factoryCalls++; return x.chat; } });
let d: PlanDeps;
let calls: ReturnType<typeof fake>['calls'];

// spinach is created first in every test that needs the default fake, so its id is 1
beforeEach(() => {
  db = openDb(':memory:');
  factoryCalls = 0;
  f = fake(planJson(1));
  calls = f.calls;
  d = depsWith(f);
});
afterEach(() => vi.restoreAllMocks());

describe('plans service', () => {
  it('no home meals → [] without AI', async () => { saveSettings(db, { ...DEFAULT_SETTINGS, homeMeals: [] }); const r = await getToday(d, T); expect(r.views).toEqual([]); expect(made()).toBe(0); });
  it('no recommendable items → notice, no AI', async () => {
    createItem(db, toNewItem(expired));
    const r = await getToday(d, T);
    expect(r.views[0]).toMatchObject({ slot: 'dinner', plan: null, notice: '冰箱里还没有能用的食材，先录点东西吧' }); expect(calls).toHaveLength(0);
  });
  it('generates once then reuses; budget from settings', async () => {
    saveSettings(db, { ...DEFAULT_SETTINGS, dailyKcal: 1800 }); createItem(db, toNewItem(spinach));
    const a = await getToday(d, T); const b = await getToday(d, T);
    expect(a.views[0].kcalBudget).toBe(630); expect(b.views[0].plan!.id).toBe(a.views[0].plan!.id); expect(calls).toHaveLength(1);
  });
  it('concurrent getToday calls generate once', async () => {
    createItem(db, toNewItem(spinach)); await Promise.all([getToday(d, T), getToday(d, T)]); expect(calls).toHaveLength(1);
  });
  it('regenerate excludes previous dishes and replaces old', async () => {
    createItem(db, toNewItem(spinach)); const first = (await getToday(d, T)).views[0].plan!;
    const v = await regeneratePlan(d, T, 'dinner');
    expect(JSON.stringify(calls[1].messages)).toContain(first.plan.dishes[0].name);
    expect(getPlan(db, first.id)!.status).toBe('replaced'); expect(v.plan!.id).not.toBe(first.id);
  });
  it('regenerate failure keeps the old plan', async () => {
    createItem(db, toNewItem(spinach)); const first = (await getToday(d, T)).views[0].plan!;
    const v = await regeneratePlan(depsWith(fake('bad')), T, 'dinner');
    expect(v.notice).toBe('AI 返回的内容无法识别，请再试一次'); expect(v.plan!.id).toBe(first.id);
    expect(getPlan(db, first.id)!.status).toBe('suggested');
  });
  it('regenerate on cooked plan throws', async () => {
    createItem(db, toNewItem(spinach)); const first = (await getToday(d, T)).views[0].plan!;
    db.prepare("UPDATE meal_plans SET status = 'cooked' WHERE id = ?").run(first.id);
    await expect(regeneratePlan(d, T, 'dinner')).rejects.toBeInstanceOf(AiError);
    await expect(regeneratePlan(d, T, 'dinner')).rejects.toThrow('这一顿已经做过了');
  });
  it('plan cooked mid-flight is not replaced', async () => {
    createItem(db, toNewItem(spinach)); const first = (await getToday(d, T)).views[0].plan!;
    const pending = regeneratePlan(d, T, 'dinner');
    cookPlan(db, first.id, []);
    const v = await pending;
    expect(v.notice).toBe('这一顿已经做过了'); expect(v.plan!.id).toBe(first.id); expect(v.plan!.status).toBe('cooked');
    expect(getPlan(db, first.id)!.status).toBe('cooked');
    expect(listPlansFor(db, T, 'dinner').filter(x => x.status === 'suggested')).toHaveLength(0);
  });
  it('AI failure → notice, nothing stored', async () => {
    createItem(db, toNewItem(spinach)); const r = await getToday(depsWith(fake('bad')), T);
    expect(r.views[0].notice).toBe('AI 返回的内容无法识别，请再试一次'); expect(listPlansFor(db, T, 'dinner')).toHaveLength(0);
  });
  it('unexpected error → generic notice, logged', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    createItem(db, toNewItem(spinach));
    const r = await getToday({ db, chat: () => { throw new Error('boom'); } }, T);
    expect(r.views[0].notice).toBe('推荐暂时出错了，请稍后再试'); expect(spy).toHaveBeenCalled();
  });
  it('missing key becomes a notice', async () => {
    createItem(db, toNewItem(spinach));
    const r = await getToday({ db, chat: () => { throw new AiError('还没配置 DeepSeek API key（.env.local 里的 DEEPSEEK_API_KEY）'); } }, T);
    expect(r.views[0].notice).toContain('还没配置 DeepSeek API key');
  });
  it('stale: fresh plan is not stale; discarding a referenced item makes it stale', async () => {
    const sp = createItem(db, toNewItem(spinach));
    const a = await getToday(d, T);
    expect(a.views[0].stale).toBe(false);
    setStatus(db, sp.id, 'discarded');
    expect((await getToday(d, T)).views[0].stale).toBe(true);
  });
  it('stale: an item added after the plan makes it stale', async () => {
    createItem(db, toNewItem(spinach));
    const a = await getToday(d, T);
    expect(a.views[0].stale).toBe(false);
    createItem(db, toNewItem(base({ name: '番茄', category: 'vegetable' })));
    db.prepare("UPDATE items SET created_at = datetime('now', '+1 minute') WHERE name = '番茄'").run();
    expect((await getToday(d, T)).views[0].stale).toBe(true);
  });
  it('stale: regenerate returns stale=false; cooked plans are never stale', async () => {
    const sp = createItem(db, toNewItem(spinach));
    await getToday(d, T);
    expect((await regeneratePlan(d, T, 'dinner')).stale).toBe(false);
    cookPlan(db, getPlan(db, 2)!.id, []);
    setStatus(db, sp.id, 'discarded');
    expect((await getToday(d, T)).views[0].stale).toBe(false);
  });
  it('thaw tips skip items no longer frozen', async () => {
    createItem(db, toNewItem(spinach)); const shrimp = createItem(db, toNewItem(frozenShrimp));
    const g = depsWith(fake(planJson(1, [{ itemId: shrimp.id, name: '虾仁', note: '明天用' }])));
    expect((await getToday(g, T)).thawTips).toHaveLength(1);
    thawItem(db, shrimp.id, T); expect((await getToday(g, T)).thawTips).toHaveLength(0);
  });
});
