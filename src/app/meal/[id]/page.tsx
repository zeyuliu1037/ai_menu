import { notFound } from 'next/navigation';
import CookForm from '@/components/CookForm';
import { getDb } from '@/db';
import { getItem } from '@/db/items';
import { getPlan } from '@/db/meals';
import { buildCookRows } from '@/lib/cook-rows';
import { SLOT_LABELS } from '@/lib/constants';
import type { PlanIngredient } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function tag(i: PlanIngredient): { label: string; cls: string } {
  if (i.toBuy) return { label: '需补买', cls: 'bg-orange-100 text-orange-700' };
  if (i.itemId != null) return { label: '库存', cls: 'bg-green-100 text-green-700' };
  return { label: '常备', cls: 'bg-stone-100 text-stone-600' };
}

export default async function MealPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const planId = /^\d+$/.test(id) ? Number(id) : NaN;
  if (!Number.isSafeInteger(planId) || planId <= 0) notFound();

  const db = getDb();
  const stored = getPlan(db, planId);
  if (!stored) notFound();

  const cookParam = Array.isArray(sp.cook) ? sp.cook[0] : sp.cook;
  const rows = buildCookRows(stored.plan.dishes, (i) => getItem(db, i));

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">🍽 {SLOT_LABELS[stored.slot]}</h1>
      <p className="text-sm text-stone-500">{stored.plan.reason}</p>

      {stored.plan.dishes.map((d, idx) => (
        <section key={idx} className="space-y-2 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
          <h2 className="text-lg font-semibold">{d.name}</h2>
          <p className="text-sm text-stone-600">
            约 {d.minutes} 分钟 · 约 {Math.round(d.kcal)} kcal · 蛋白质 {Math.round(d.protein)}g · 碳水{' '}
            {Math.round(d.carbs)}g · 脂肪 {Math.round(d.fat)}g
          </p>
          <h3 className="pt-1 font-medium">用料</h3>
          <ul className="space-y-1">
            {d.ingredients.map((ing, j) => {
              const t = tag(ing);
              return (
                <li key={j} className="flex items-center gap-2 text-base">
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${t.cls}`}>{t.label}</span>
                  <span className="min-w-0 flex-1">{ing.name}</span>
                  {ing.amount != null && (
                    <span className="shrink-0 text-sm text-stone-600">
                      {ing.amount}
                      {ing.unit ? ' ' + ing.unit : ''}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          <h3 className="pt-1 font-medium">步骤</h3>
          <ol className="list-decimal space-y-1 pl-5 text-base">
            {d.steps.map((s, j) => (
              <li key={j}>{s}</li>
            ))}
          </ol>
        </section>
      ))}

      {stored.status === 'cooked' ? (
        <p className="font-semibold text-green-700">✅ 已记录</p>
      ) : stored.status === 'replaced' ? (
        <p className="text-stone-500">这个推荐已经被换掉了</p>
      ) : (
        <CookForm planId={stored.id} rows={rows} defaultOpen={cookParam === '1'} />
      )}
    </div>
  );
}
