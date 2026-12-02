'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  consumeSomeAction,
  discardItemAction,
  finishItemAction,
  thawItemAction,
  type ActionError,
} from '@/app/actions/items';
import ExpiryBadge from '@/components/ExpiryBadge';
import { formatQty } from '@/lib/units';
import type { Item } from '@/lib/types';

const btnCls = 'min-h-11 rounded-xl border border-stone-300 bg-white px-3 text-base disabled:opacity-50';

export default function ItemCard({ item, today }: { item: Item; today: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [qty, setQty] = useState(item.quantity != null ? formatQty(item.quantity) : '');

  async function run(fn: () => Promise<ActionError | void>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fn();
      if (res && 'error' in res) setError(res.error);
      else setEditing(false);
    } catch {
      setError('操作失败，请再试一次');
    } finally {
      setBusy(false);
    }
  }

  function confirmConsume() {
    const n = Number(qty);
    if (qty.trim() === '' || !Number.isFinite(n) || n < 0) {
      setError('剩余数量不对');
      return;
    }
    void run(() => consumeSomeAction(item.id, n));
  }

  const qtyText = item.quantity != null ? `${formatQty(item.quantity)}${item.unit ? ' ' + item.unit : ''}` : item.unit ?? '';

  return (
    <li className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-stone-200">
      <div
        role="link"
        tabIndex={0}
        onClick={() => router.push(`/items/${item.id}`)}
        onKeyDown={(e) => { if (e.key === 'Enter') router.push(`/items/${item.id}`); }}
        className="flex cursor-pointer items-center gap-3"
      >
        {item.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={'/photos/' + item.photo} alt={item.name} className="size-16 shrink-0 rounded-xl object-cover" />
        ) : (
          <span className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-4xl">
            {item.emoji}
          </span>
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-baseline gap-2">
            <span className="truncate text-lg font-semibold">{item.name}</span>
            {qtyText && <span className="shrink-0 text-sm text-stone-500">{qtyText}</span>}
          </div>
          <ExpiryBadge item={item} today={today} />
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-2 rounded-xl bg-red-50 p-2 text-sm text-red-700 ring-1 ring-red-200">
          {error}
        </p>
      )}

      {editing && (
        <div className="mt-3 flex items-center gap-2">
          <label className="flex flex-1 items-center gap-2">
            <span className="shrink-0 text-sm text-stone-600">还剩</span>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              aria-label="剩余数量"
              className="min-h-11 w-full rounded-xl border border-stone-300 px-3 text-base focus:border-orange-500 focus:outline-none"
            />
            {item.unit && <span className="shrink-0 text-sm text-stone-600">{item.unit}</span>}
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={confirmConsume}
            className="min-h-11 rounded-xl bg-orange-500 px-4 font-semibold text-white disabled:opacity-50"
          >
            确定
          </button>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => {
            if (!editing) setQty(item.quantity != null ? formatQty(item.quantity) : '');
            setEditing((v) => !v);
            setError(null);
          }} className={btnCls}>
          用掉一些
        </button>
        <button type="button" disabled={busy} onClick={() => void run(() => finishItemAction(item.id))} className={btnCls}>
          吃完
        </button>
        <button type="button" disabled={busy} onClick={() => void run(() => discardItemAction(item.id))} className={btnCls}>
          丢弃
        </button>
        {item.storage === 'freezer' && (
          <button type="button" disabled={busy} onClick={() => void run(() => thawItemAction(item.id))} className={btnCls}>
            解冻
          </button>
        )}
      </div>
    </li>
  );
}
