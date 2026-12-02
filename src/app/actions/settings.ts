'use server';

import { revalidatePath } from 'next/cache';
import { ZodError } from 'zod';
import { getDb } from '@/db';
import { saveSettings } from '@/db/settings';
import type { Settings } from '@/lib/types';

export type SaveSettingsResult = { ok: true } | { error: string };

function num(v: FormDataEntryValue | null): number {
  if (v === null) return NaN;
  const s = String(v).trim();
  return s === '' ? NaN : Number(s);
}

export async function saveSettingsAction(formData: FormData): Promise<SaveSettingsResult> {
  try {
    const kcalRaw = String(formData.get('dailyKcal') ?? '').trim();
    saveSettings(getDb(), {
      dailyKcal: kcalRaw === '' ? null : Number(kcalRaw),
      homeMeals: formData.getAll('homeMeals').map(String),
      ratios: {
        breakfast: num(formData.get('ratio_breakfast')),
        lunch: num(formData.get('ratio_lunch')),
        dinner: num(formData.get('ratio_dinner')),
      },
      avoid: String(formData.get('avoid') ?? ''),
      tastes: String(formData.get('tastes') ?? ''),
      maxCookMinutes: num(formData.get('maxCookMinutes')),
    } as unknown as Settings); // raw form values; the zod schema validates them
    revalidatePath('/settings');
    revalidatePath('/');
    return { ok: true };
  } catch (e) {
    if (e instanceof ZodError) {
      return { error: e.issues[0]?.message ?? '保存失败，请再试一次' };
    }
    return { error: '保存失败，请再试一次' };
  }
}
