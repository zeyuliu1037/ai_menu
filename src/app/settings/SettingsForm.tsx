'use client';

import { useState, useTransition } from 'react';
import { saveSettingsAction } from '@/app/actions/settings';
import { SLOT_LABELS, SLOT_ORDER } from '@/lib/constants';
import type { Settings } from '@/lib/types';

const inputCls =
  'min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base focus:border-orange-500 focus:outline-none';
const cardCls = 'rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200';

export default function SettingsForm({ settings }: { settings: Settings }) {
  const [ratios, setRatios] = useState<Record<string, string>>({
    breakfast: String(settings.ratios.breakfast),
    lunch: String(settings.ratios.lunch),
    dinner: String(settings.ratios.dinner),
  });
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const total = SLOT_ORDER.reduce((sum, s) => sum + (Number(ratios[s]) || 0), 0);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setMessage(null);
    startTransition(async () => {
      const res = await saveSettingsAction(fd);
      setMessage('error' in res ? { kind: 'error', text: res.error } : { kind: 'ok', text: '已保存' });
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <section className={cardCls}>
        <label className="block">
          <span className="mb-1 block font-medium">每日热量目标（kcal）</span>
          <input
            name="dailyKcal"
            type="number"
            inputMode="numeric"
            defaultValue={settings.dailyKcal ?? ''}
            placeholder="留空表示不设"
            className={inputCls}
          />
        </label>
      </section>

      <section className={cardCls}>
        <span className="mb-2 block font-medium">在家做的餐次</span>
        <div className="flex gap-3">
          {SLOT_ORDER.map((s) => (
            <label key={s} className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-stone-300">
              <input
                type="checkbox"
                name="homeMeals"
                value={s}
                defaultChecked={settings.homeMeals.includes(s)}
                className="size-5 accent-orange-500"
              />
              {SLOT_LABELS[s]}
            </label>
          ))}
        </div>
      </section>

      <section className={cardCls}>
        <span className="mb-2 block font-medium">三顿比例（%）</span>
        <div className="flex gap-3">
          {SLOT_ORDER.map((s) => (
            <label key={s} className="flex-1">
              <span className="mb-1 block text-sm text-stone-500">{SLOT_LABELS[s]}</span>
              <input
                name={`ratio_${s}`}
                type="number"
                inputMode="numeric"
                value={ratios[s]}
                onChange={(e) => setRatios((r) => ({ ...r, [s]: e.target.value }))}
                className={inputCls}
              />
            </label>
          ))}
        </div>
        {total !== 100 && (
          <p className="mt-2 text-sm text-amber-700">三顿比例加起来不是 100%</p>
        )}
      </section>

      <section className={cardCls}>
        <label className="block">
          <span className="mb-1 block font-medium">忌口 / 不爱吃</span>
          <textarea name="avoid" rows={3} defaultValue={settings.avoid} className={inputCls} />
        </label>
      </section>

      <section className={cardCls}>
        <label className="block">
          <span className="mb-1 block font-medium">口味偏好</span>
          <textarea name="tastes" rows={3} defaultValue={settings.tastes} className={inputCls} />
        </label>
      </section>

      <section className={cardCls}>
        <label className="block">
          <span className="mb-1 block font-medium">最长烹饪时间（分钟）</span>
          <input
            name="maxCookMinutes"
            type="number"
            inputMode="numeric"
            defaultValue={settings.maxCookMinutes}
            className={inputCls}
          />
        </label>
      </section>

      <button
        type="submit"
        disabled={pending}
        className="min-h-12 w-full rounded-xl bg-orange-500 font-semibold text-white disabled:opacity-60"
      >
        {pending ? '保存中…' : '保存'}
      </button>
      {message && (
        <p role="status" className={message.kind === 'ok' ? 'text-center text-green-700' : 'text-center text-red-600'}>
          {message.text}
        </p>
      )}
    </form>
  );
}
