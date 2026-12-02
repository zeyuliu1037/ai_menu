import { getDb } from '@/db';
import { listCooked } from '@/db/meals';
import { SLOT_LABELS } from '@/lib/constants';
import { formatMonthDay } from '@/lib/dates';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export default function HistoryPage() {
  const cooked = listCooked(getDb());
  const groups = new Map<string, typeof cooked>();
  for (const m of cooked) {
    const g = groups.get(m.date);
    if (g) g.push(m);
    else groups.set(m.date, [m]);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">记录</h1>

      {cooked.length === 0 ? (
        <p className="py-10 text-center text-stone-500">还没有做饭记录</p>
      ) : (
        [...groups.entries()].map(([date, meals]) => (
          <section key={date} className="space-y-2">
            <h2 className="text-lg font-semibold">{formatMonthDay(date)}</h2>
            <ul className="space-y-2">
              {meals.map((m) => (
                <li
                  key={m.id}
                  className="rounded-xl bg-white p-3 text-base shadow-sm ring-1 ring-stone-200"
                >
                  {formatMonthDay(m.date)} · {SLOT_LABELS[m.slot]}：{m.dishNames.join('、')} · 约{' '}
                  {Math.round(m.kcal)} kcal · 蛋白质 {Math.round(m.protein)}g
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
