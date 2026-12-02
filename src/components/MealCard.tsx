'use client';

import Link from 'next/link';
import { useState } from 'react';
import { planTotals } from '@/lib/calories';
import { SLOT_LABELS } from '@/lib/constants';
import type { PlanView } from '@/services/plans';

const btnCls =
  'flex min-h-11 flex-1 items-center justify-center rounded-xl border border-stone-300 bg-white px-3 text-base disabled:opacity-50';
const primaryCls =
  'flex min-h-11 flex-1 items-center justify-center rounded-xl bg-orange-500 px-3 text-base font-semibold text-white';

export default function MealCard({ initial }: { initial: PlanView }) {
  const [view, setView] = useState<PlanView>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function regenerate() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/plans/regenerate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slot: view.slot }),
      });
      let body: unknown = null;
      try {
        body = await res.json();
      } catch {
        body = null;
      }
      if (res.status === 200 && body && typeof body === 'object') {
        setView(body as PlanView);
      } else {
        const msg = body && typeof body === 'object' && 'error' in body ? (body as { error: unknown }).error : null;
        setError(typeof msg === 'string' && msg ? msg : '换一个失败，请再试一次');
      }
    } catch {
      setError('网络不通，请再试一次');
    } finally {
      setBusy(false);
    }
  }

  const { plan, notice } = view;
  const title = `🍽 ${SLOT_LABELS[view.slot]}${view.kcalBudget != null ? ` · 预算约 ${view.kcalBudget} kcal` : ''}`;
  const ingredients = plan ? plan.plan.dishes.flatMap((d) => d.ingredients) : [];
  const stock = [...new Set(ingredients.filter((i) => i.itemId != null).map((i) => i.name))];
  const toBuy = [...new Set(ingredients.filter((i) => i.toBuy).map((i) => i.name))];
  const totals = plan ? planTotals(plan.plan.dishes) : null;
  const cooked = plan?.status === 'cooked';
  const noticeNeedsAdd = notice != null && view.noticeKind === 'no_items';
  const canRetry = !plan && notice != null && view.noticeKind === 'error';

  return (
    <section className="space-y-2 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
      <h2 className="text-lg font-semibold">{title}</h2>

      {plan && totals && (
        <>
          <p className="text-base font-medium">{plan.plan.dishes.map((d) => d.name).join(' + ')}</p>
          <p className="text-sm text-stone-700">
            约 {Math.round(totals.kcal)} kcal · 蛋白质 {Math.round(totals.protein)}g · 碳水 {Math.round(totals.carbs)}g
            · 脂肪 {Math.round(totals.fat)}g
          </p>
          {stock.length > 0 && <p className="text-sm text-stone-700">用到库存：{stock.join('、')}</p>}
          {toBuy.length > 0 && <p className="text-sm text-orange-700">需补买：{toBuy.join('、')}</p>}
          <p className="text-sm text-stone-500">{plan.plan.reason}</p>
        </>
      )}

      {notice && (
        <p className="rounded-xl bg-yellow-50 p-2 text-sm text-yellow-800 ring-1 ring-yellow-200">
          {notice}
          {noticeNeedsAdd && (
            <>
              {' '}
              <Link href="/add" className="font-semibold underline">
                去录入 →
              </Link>
            </>
          )}
        </p>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-2 text-sm text-red-700 ring-1 ring-red-200">
          {error}
        </p>
      )}

      {canRetry && (
        <div className="flex gap-2 pt-1">
          <button type="button" disabled={busy} onClick={() => void regenerate()} className={btnCls}>
            再试一次
          </button>
        </div>
      )}

      {plan && !cooked && view.stale && (
        <p className="text-sm text-stone-500">库存有变化，可以点「换一个」重新推荐</p>
      )}

      {plan && cooked && <p className="font-semibold text-green-700">✅ 已记录</p>}

      {plan && (
        <div className="flex gap-2 pt-1">
          {!cooked && (
            <button type="button" disabled={busy} onClick={() => void regenerate()} className={btnCls}>
              换一个
            </button>
          )}
          {busy ? (
            <span className={btnCls + ' opacity-50'} aria-disabled="true">看做法</span>
          ) : (
            <Link href={`/meal/${plan.id}`} className={btnCls}>
              看做法
            </Link>
          )}
          {!cooked &&
            (busy ? (
              <span className={primaryCls + ' opacity-50'} aria-disabled="true">就做这个</span>
            ) : (
              <Link href={`/meal/${plan.id}?cook=1`} className={primaryCls}>
                就做这个
              </Link>
            ))}
        </div>
      )}
      {busy && <p className="text-sm text-stone-500">{plan ? '换一个中…' : '生成中…'}</p>}
    </section>
  );
}
