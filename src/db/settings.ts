import { z } from 'zod';
import type { Db } from './index';
import { DEFAULT_SETTINGS, SLOT_ORDER } from '@/lib/constants';
import type { Settings } from '@/lib/types';

const ratio = z.number({ message: '比例要是数字' }).int('比例要是整数').min(0, '比例要在 0 到 100 之间').max(100, '比例要在 0 到 100 之间');

export const settingsSchema = z.object({
  dailyKcal: z
    .number({ message: '每日热量要是数字' })
    .int('每日热量要是整数')
    .min(800, '每日热量要在 800 到 5000 之间')
    .max(5000, '每日热量要在 800 到 5000 之间')
    .nullable(),
  homeMeals: z
    .array(z.enum(['breakfast', 'lunch', 'dinner'], { message: '餐次不正确' }))
    .transform(a => SLOT_ORDER.filter(s => a.includes(s))),
  ratios: z.object({ breakfast: ratio, lunch: ratio, dinner: ratio }),
  avoid: z.string().trim(),
  tastes: z.string().trim(),
  maxCookMinutes: z
    .number({ message: '做饭时间要是数字' })
    .int('做饭时间要是整数')
    .min(5, '做饭时间要在 5 到 180 分钟之间')
    .max(180, '做饭时间要在 5 到 180 分钟之间'),
});

export function getSettings(db: Db): Settings {
  const row = db.prepare('SELECT json FROM settings WHERE id = 1').get() as { json: string } | undefined;
  if (!row) return DEFAULT_SETTINGS;
  try {
    const parsed = settingsSchema.safeParse({ ...DEFAULT_SETTINGS, ...JSON.parse(row.json) });
    return parsed.success ? parsed.data : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(db: Db, s: Settings): Settings {
  const parsed = settingsSchema.parse(s);
  db.prepare(
    'INSERT INTO settings (id, json) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET json = excluded.json',
  ).run(JSON.stringify(parsed));
  return parsed;
}
