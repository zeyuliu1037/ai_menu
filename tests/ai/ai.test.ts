import { describe, it, expect } from 'vitest';
import { fake } from '../helpers';
import { AiError, createDeepSeekChat } from '@/ai/chat';
import { callJson } from '@/ai/call-json';
import { recognizeFoodPhoto } from '@/ai/recognize';
import { recommendMeal, normalizePlan } from '@/ai/recommend';
import { suggestShelfLifeAI } from '@/ai/shelf-life';
import { CATEGORY_EMOJI } from '@/lib/constants';
import type { MealPlan, PlanIngredient } from '@/lib/types';

const req = { model: 'm', messages: [], maxTokens: 100 };

const validPlanJson = {
  dishes: [
    {
      name: '蒜蓉菠菜',
      ingredients: [{ itemId: 1, name: '菠菜', amount: 300, unit: 'g', toBuy: false }],
      steps: ['焯水', '大火快炒'],
      minutes: 10,
      kcal: 120,
      protein: 6,
      carbs: 10,
      fat: 6,
    },
  ],
  reason: '菠菜明天到期',
  thaw: [],
};

describe('ai layer', () => {
  it('callJson retries once on blank content', async () => {
    const { chat, calls } = fake('   ', '{"a":1}');
    await expect(callJson(chat, req, r => r)).resolves.toEqual({ a: 1 });
    expect(calls).toHaveLength(2);
  });
  it('callJson gives up after two failures', async () => {
    const { chat, calls } = fake('not json');
    await expect(callJson(chat, req, r => r)).rejects.toThrow('AI 返回的内容无法识别，请再试一次');
    expect(calls).toHaveLength(2);
  });
  it('callJson does not retry AiError', async () => {
    const { chat, calls } = fake(new AiError('x'));
    await expect(callJson(chat, req, r => r)).rejects.toThrow('x');
    expect(calls).toHaveLength(1);
  });
  it('callJson retries ordinary errors and parse errors', async () => {
    const { chat, calls } = fake(new Error('network'), '{"a":1}');
    await expect(callJson(chat, req, r => r)).resolves.toEqual({ a: 1 });
    expect(calls).toHaveLength(2);
    const f = fake('{"a":1}');
    await expect(callJson(f.chat, req, () => { throw new Error('bad'); })).rejects.toThrow('无法识别');
    expect(f.calls).toHaveLength(2);
  });
  it('createDeepSeekChat without key', () =>
    expect(() => createDeepSeekChat('')).toThrow('还没配置 DeepSeek API key'));

  it('recognizeFoodPhoto sends image and coerces fields', async () => {
    const { chat, calls } = fake(JSON.stringify({ items: [{ name: '牛奶', category: 'weird', storage: 'fridge', quantity: 1, unit: '盒', shelfLifeDays: null, printedExpiryDate: '2026-12-10', dateKind: 'best_before', emoji: '' }] }));
    const items = await recognizeFoodPhoto(chat, 'data:image/jpeg;base64,AAAA');
    expect(items[0]).toMatchObject({ name: '牛奶', category: 'other', emoji: CATEGORY_EMOJI.other, printedExpiryDate: '2026-12-10', dateKind: 'best_before' });
    expect(calls[0].model).toBe('deepseek-flash');
    const sent = JSON.stringify(calls[0].messages);
    expect(sent).toContain('data:image/jpeg;base64,AAAA');
    expect(sent.toLowerCase()).toContain('json');
  });
  it('recognize allows empty result', async () => {
    expect(await recognizeFoodPhoto(fake('{"items":[]}').chat, 'data:image/jpeg;base64,AAAA')).toEqual([]);
  });
  it('recognize coerces bad fields and drops nameless items', async () => {
    const raw = { items: [
      { name: ' ', category: 'meat' },
      { category: 'meat' },
      { name: '鸡胸肉', category: 'meat', storage: 'x', quantity: -1, unit: '', shelfLifeDays: 2.6, printedExpiryDate: '12/10', dateKind: 'zzz' },
    ] };
    const items = await recognizeFoodPhoto(fake(JSON.stringify(raw)).chat, 'data:image/jpeg;base64,AAAA');
    expect(items).toEqual([{ name: '鸡胸肉', category: 'meat', storage: 'fridge', quantity: null, unit: null, shelfLifeDays: 3, printedExpiryDate: null, dateKind: 'use_by', emoji: CATEGORY_EMOJI.meat }]);
  });

  it('normalizePlan', () => {
    const ing = (o: Partial<PlanIngredient>): PlanIngredient => ({ itemId: null, name: 'x', amount: null, unit: null, toBuy: false, ...o });
    const p = (ings: PlanIngredient[]): MealPlan => ({ dishes: [{ name: 'd', ingredients: ings, steps: ['s'], minutes: 10, kcal: 1, protein: 1, carbs: 1, fat: 1 }], reason: '', thaw: [] });
    expect(normalizePlan(p([ing({ itemId: 999, name: '豆腐' })]), new Set([1])).dishes[0].ingredients[0].itemId).toBeNull();
    expect(() => normalizePlan(p([ing({ name: '葱', toBuy: true }), ing({ name: '姜', toBuy: true }), ing({ name: '蒜', toBuy: true })]), new Set())).toThrow();
  });
  it('normalizePlan dedups to-buy names across dishes and drops unknown thaw ids', () => {
    const ing = (name: string, toBuy: boolean): PlanIngredient => ({ itemId: null, name, amount: null, unit: null, toBuy });
    const dish = (ings: PlanIngredient[]) => ({ name: 'd', ingredients: ings, steps: ['s'], minutes: 1, kcal: 1, protein: 1, carbs: 1, fat: 1 });
    const plan: MealPlan = {
      dishes: [dish([ing('葱', true), ing('姜', true)]), dish([ing('葱', true)])],
      reason: '',
      thaw: [{ itemId: 1, name: '虾', note: 'n' }, { itemId: 9, name: '鱼', note: 'n' }],
    };
    const out = normalizePlan(plan, new Set([1]));
    expect(out.thaw.map(t => t.itemId)).toEqual([1]);
    plan.dishes.push(dish([ing('蒜', true)]));
    expect(() => normalizePlan(plan, new Set([1]))).toThrow();
  });
  it('recommendMeal sends context', async () => {
    const { chat, calls } = fake(JSON.stringify(validPlanJson));
    const plan = await recommendMeal(chat, { date: '2026-12-02', slot: 'dinner', kcalBudget: 630, inventory: [{ id: 1, name: '菠菜', category: 'vegetable', storage: 'fridge', quantity: 300, unit: 'g', daysLeft: 1, dateKind: 'use_by', status: 'soon' }], avoid: '香菜', tastes: '', maxCookMinutes: 30, recentDishes: ['番茄炒蛋'], excludeDishes: [] });
    const sent = JSON.stringify(calls[0].messages);
    for (const s of ['菠菜', '630', '香菜', '番茄炒蛋']) expect(sent).toContain(s);
    expect(sent.toLowerCase()).toContain('json');
    expect(plan.dishes[0].ingredients[0].itemId).toBe(1);
  });
  it('recommendMeal retries when plan has too many to-buy items', async () => {
    const bad = { ...validPlanJson, dishes: [{ ...validPlanJson.dishes[0], ingredients: ['a', 'b', 'c'].map(name => ({ itemId: null, name, amount: 1, unit: 'g', toBuy: true })) }] };
    const { chat, calls } = fake(JSON.stringify(bad), JSON.stringify(validPlanJson));
    await recommendMeal(chat, { date: '2026-12-02', slot: 'dinner', kcalBudget: null, inventory: [{ id: 1, name: '菠菜', category: 'vegetable', storage: 'fridge', quantity: 300, unit: 'g', daysLeft: 1, dateKind: 'use_by', status: 'soon' }], avoid: '', tastes: '', maxCookMinutes: 30, recentDishes: [], excludeDishes: [] });
    expect(calls).toHaveLength(2);
  });

  it('suggestShelfLifeAI', async () => {
    const { chat, calls } = fake(JSON.stringify({ category: 'seafood', shelfLifeDays: 2, dateKind: 'use_by', emoji: '🦐' }));
    expect(await suggestShelfLifeAI(chat, '鲜虾', 'fridge')).toEqual({ category: 'seafood', shelfLifeDays: 2, dateKind: 'use_by', emoji: '🦐' });
    expect(JSON.stringify(calls[0].messages)).toContain('鲜虾');
    await expect(suggestShelfLifeAI(fake('{"category":"x","shelfLifeDays":0,"dateKind":"use_by","emoji":"a"}').chat, 'x', 'pantry')).rejects.toThrow('无法识别');
  });

  // deepseek-flash 是推理模型，max_tokens 同时包含思考 token。2026-12-02 实测：
  // 推荐 3000 时一半请求 finish_reason=length（思考吃掉 2000–3000），放开后单次最多用 4833；
  // 保质期 300 时"腐乳"要 349。预算太小会让 JSON 被截断，表现为"AI 返回的内容无法识别"。
  it('token budgets leave room for reasoning tokens', async () => {
    const r = fake(JSON.stringify(validPlanJson));
    await recommendMeal(r.chat, { date: '2026-12-02', slot: 'lunch', kcalBudget: 1260, inventory: [{ id: 1, name: '菠菜', category: 'vegetable', storage: 'fridge', quantity: 300, unit: 'g', daysLeft: 1, dateKind: 'use_by', status: 'soon' }], avoid: '', tastes: '', maxCookMinutes: 30, recentDishes: [], excludeDishes: [] });
    expect(r.calls[0].maxTokens).toBeGreaterThanOrEqual(16000);

    const v = fake('{"items":[]}');
    await recognizeFoodPhoto(v.chat, 'data:image/jpeg;base64,AAAA');
    expect(v.calls[0].maxTokens).toBeGreaterThanOrEqual(16000);

    const s = fake(JSON.stringify({ category: 'soy', shelfLifeDays: 90, dateKind: 'best_before', emoji: '🫘' }));
    await suggestShelfLifeAI(s.chat, '腐乳', 'fridge');
    expect(s.calls[0].maxTokens).toBeGreaterThanOrEqual(4000);
  });
});
