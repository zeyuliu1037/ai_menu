'use client';

import { useState } from 'react';
import { cookAction } from '@/app/actions/meals';
import type { CookRow } from '@/lib/cook-rows';
import { formatQty } from '@/lib/units';

const inputCls =
  'min-h-11 w-24 rounded-xl border border-stone-300 bg-white px-3 text-base focus:border-orange-500 focus:outline-none disabled:opacity-50';

export default function CookForm({
  planId,
  rows,
  defaultOpen,
}: {
  planId: number;
  rows: CookRow[];
  defaultOpen: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [amounts, setAmounts] = useState<Record<number, string>>(
    Object.fromEntries(rows.map((r) => [r.itemId, r.amount != null ? String(r.amount) : ''])),
  );
  const [usedUp, setUsedUp] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (busy || locked) return;
    const ds = [];
    for (const r of rows) {
      if (r.disabled) continue;
      const raw = (amounts[r.itemId] ?? '').trim();
      let amount: number | null = null;
      if (raw !== '') {
        amount = Number(raw);
        if (!Number.isFinite(amount) || amount < 0) {
          setError(`「${r.name}」的用量不对`);
          return;
        }
      }
      ds.push({ itemId: r.itemId, amount, usedUp: !!usedUp[r.itemId] });
    }
    setBusy(true);
    setLocked(true);
    setError(null);
    try {
      const res = await cookAction(planId, ds);
      // 成功时服务端 redirect，不会返回；能返回就是出错
      if (res && 'error' in res) {
        setError(res.error);
        setLocked(false);
      }
    } catch (e) {
      // redirect 在客户端表现为框架内部处理，不会走到这里；其他异常解锁让用户重试
      if (e && typeof e === 'object' && 'digest' in e && String((e as { digest: unknown }).digest).startsWith('NEXT_REDIRECT')) {
        throw e;
      }
      setError('记录失败，请再试一次');
      setLocked(false);
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-11 w-full rounded-xl bg-orange-500 px-4 text-base font-semibold text-white"
      >
        就做这个
      </button>
    );
  }

  return (
    <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
      <h2 className="text-lg font-semibold">扣减库存</h2>
      {rows.length === 0 && <p className="text-sm text-stone-500">这顿没有用到库存食材</p>}
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.itemId} className="space-y-1">
            <div className="flex items-baseline gap-2">
              <span className="font-medium">{r.name}</span>
              {r.disabled ? (
                <span className="text-sm text-stone-500">已不在库存</span>
              ) : (
                <span className="text-sm text-stone-500">
                  现有 {r.quantity != null ? formatQty(r.quantity) : '未记录数量'}
                  {r.unit ? ' ' + r.unit : ''}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2">
                <span className="text-sm text-stone-600">用量</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  disabled={r.disabled || locked}
                  value={amounts[r.itemId] ?? ''}
                  onChange={(e) => setAmounts((a) => ({ ...a, [r.itemId]: e.target.value }))}
                  aria-label={`${r.name}用量`}
                  className={inputCls}
                />
                {r.unit && <span className="text-sm text-stone-600">{r.unit}</span>}
              </label>
              <label className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  disabled={r.disabled || locked}
                  checked={!!usedUp[r.itemId]}
                  onChange={(e) => setUsedUp((u) => ({ ...u, [r.itemId]: e.target.checked }))}
                  className="size-5"
                />
                <span className="text-base">用完</span>
              </label>
            </div>
          </li>
        ))}
      </ul>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-2 text-sm text-red-700 ring-1 ring-red-200">
          {error}
        </p>
      )}

      <button
        type="button"
        disabled={busy || locked}
        onClick={() => void submit()}
        className="min-h-11 w-full rounded-xl bg-orange-500 px-4 text-base font-semibold text-white disabled:opacity-50"
      >
        {busy || locked ? '记录中…' : '确认扣减'}
      </button>
    </section>
  );
}
