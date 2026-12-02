import { readFileSync } from 'node:fs';
import { loadEnvConfig } from '@next/env';
import { AiError, createDeepSeekChat } from '../src/ai/chat';
import { recognizeFoodPhoto } from '../src/ai/recognize';
import { recommendMeal } from '../src/ai/recommend';
import { todayISO } from '../src/lib/dates';

async function main() {
  loadEnvConfig(process.cwd());
  const chat = createDeepSeekChat();

  const jpegPath = process.argv[2];
  if (jpegPath) {
    const dataUrl = `data:image/jpeg;base64,${readFileSync(jpegPath).toString('base64')}`;
    console.log('识别结果：');
    console.log(JSON.stringify(await recognizeFoodPhoto(chat, dataUrl), null, 2));
  }

  const plan = await recommendMeal(chat, {
    date: todayISO(),
    slot: 'dinner',
    kcalBudget: 630,
    inventory: [
      { id: 1, name: '菠菜', category: 'vegetable', storage: 'fridge', quantity: 300, unit: 'g', daysLeft: 1, dateKind: 'use_by', status: 'soon' },
      { id: 2, name: '鸡腿', category: 'poultry_egg', storage: 'fridge', quantity: 2, unit: '个', daysLeft: 2, dateKind: 'use_by', status: 'soon' },
      { id: 3, name: '鲜虾', category: 'seafood', storage: 'freezer', quantity: 200, unit: 'g', daysLeft: 20, dateKind: 'best_before', status: 'ok' },
    ],
    avoid: '香菜',
    tastes: '清淡',
    maxCookMinutes: 30,
    recentDishes: [],
    excludeDishes: [],
  });
  console.log('推荐结果：');
  console.log(JSON.stringify(plan, null, 2));
}

main().catch(e => {
  console.error(e instanceof AiError ? e.message : `调用失败：${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
});
