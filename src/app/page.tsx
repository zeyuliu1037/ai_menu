import Link from 'next/link';
import ExpiryBadge from '@/components/ExpiryBadge';
import TodayMeals from '@/components/TodayMeals';
import { getDb } from '@/db';
import { listItems } from '@/db/items';
import { getSettings } from '@/db/settings';
import { formatMonthDay, todayISO } from '@/lib/dates';
import { daysLeft, expiryStatus } from '@/lib/expiry';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export default function HomePage() {
  const db = getDb();
  const today = todayISO();
  const settings = getSettings(db);
  const expiring = listItems(db, { status: 'active' })
    .filter((i) => expiryStatus(i, today) !== 'ok')
    .sort((a, b) => daysLeft(a, today) - daysLeft(b, today));

  return (
    <div className="space-y-4">
      <header className="flex items-baseline justify-between">
        <h1 className="text-2xl font-bold">{formatMonthDay(today)}</h1>
        {settings.dailyKcal != null && (
          <span className="text-sm text-stone-600">今日目标 {settings.dailyKcal} kcal</span>
        )}
      </header>

      {settings.dailyKcal == null && (
        <Link
          href="/settings"
          className="block rounded-xl bg-orange-50 p-3 text-base text-orange-700 ring-1 ring-orange-200"
        >
          还没设置每日热量目标，去设置 →
        </Link>
      )}

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">⚠️ 快过期</h2>
        {expiring.length === 0 ? (
          <p className="text-stone-500">没有快过期的东西 👍</p>
        ) : (
          <ul className="space-y-2">
            {expiring.map((it) => (
              <li key={it.id}>
                <Link
                  href={`/items/${it.id}`}
                  className="flex min-h-11 items-center gap-3 rounded-xl bg-white p-2 shadow-sm ring-1 ring-stone-200"
                >
                  <span className="text-2xl">{it.emoji}</span>
                  <span className="min-w-0 flex-1 truncate text-base font-medium">{it.name}</span>
                  <ExpiryBadge item={it} today={today} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <TodayMeals />
    </div>
  );
}
