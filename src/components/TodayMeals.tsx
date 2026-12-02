'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { thawItemAction } from '@/app/actions/items';
import MealCard from '@/components/MealCard';
import type { TodayResponse } from '@/services/plans';

export default function TodayMeals() {
  const [data, setData] = useState<TodayResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [thawError, setThawError] = useState<string | null>(null);
  const [thawBusy, setThawBusy] = useState<number | null>(null);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/plans', { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error('bad status');
        return res.json() as Promise<TodayResponse>;
      })
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch(() => {
        if (!cancelled) setError('加载今天的推荐失败了');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  function retry() {
    setLoading(true);
    setError(null);
    setAttempt((n) => n + 1);
  }

  async function thaw(itemId: number) {
    if (thawBusy != null) return;
    setThawBusy(itemId);
    setThawError(null);
    try {
      const res = await thawItemAction(itemId);
      if (res && 'error' in res) {
        setThawError(res.error);
      } else {
        setData((d) => (d ? { ...d, thawTips: d.thawTips.filter((t) => t.itemId !== itemId) } : d));
      }
    } catch {
      setThawError('操作失败，请再试一次');
    } finally {
      setThawBusy(null);
    }
  }

  if (loading) return <p className="py-6 text-center text-stone-500">正在想今天吃什么…</p>;

  if (error || !data) {
    return (
      <div className="space-y-2 py-6 text-center">
        <p role="alert" className="text-red-700">{error ?? '加载今天的推荐失败了'}</p>
        <button
          type="button"
          onClick={retry}
          className="min-h-11 rounded-xl border border-stone-300 bg-white px-4 text-base"
        >
          重试
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {data.thawTips.length > 0 && (
        <section className="space-y-2">
          {data.thawTips.map((tip) => (
            <div
              key={tip.itemId}
              className="flex items-center gap-2 rounded-xl bg-sky-50 p-3 ring-1 ring-sky-200"
            >
              <p className="min-w-0 flex-1 text-base">
                🧊 今晚拿出来解冻：{tip.name}{tip.note.trim() ? `（${tip.note.trim()}）` : ''}
              </p>
              <button
                type="button"
                disabled={thawBusy != null}
                onClick={() => void thaw(tip.itemId)}
                className="min-h-11 shrink-0 rounded-xl border border-stone-300 bg-white px-3 text-base disabled:opacity-50"
              >
                解冻
              </button>
            </div>
          ))}
          {thawError && (
            <p role="alert" className="rounded-xl bg-red-50 p-2 text-sm text-red-700 ring-1 ring-red-200">
              {thawError}
            </p>
          )}
        </section>
      )}

      {data.views.length === 0 ? (
        <p className="py-6 text-center text-stone-500">
          <Link href="/settings" className="text-orange-700 underline">设置里还没勾选在家做的餐次</Link>
        </p>
      ) : (
        data.views.map((v) => <MealCard key={v.slot} initial={v} />)
      )}
    </div>
  );
}
