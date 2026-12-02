import Link from 'next/link';
import FridgeSearch from '@/components/FridgeSearch';
import ItemCard from '@/components/ItemCard';
import { getDb } from '@/db';
import { listItems } from '@/db/items';
import { CATEGORY_LABELS, STORAGE_LABELS } from '@/lib/constants';
import { todayISO } from '@/lib/dates';
import type { Category, Storage } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const STORAGES = Object.keys(STORAGE_LABELS) as Storage[];
const CATEGORIES = Object.keys(CATEGORY_LABELS) as Category[];

function first(v: string | string[] | undefined): string {
  return Array.isArray(v) ? (v[0] ?? '') : (v ?? '');
}

function href(storage: Storage, category: Category | undefined, q: string): string {
  const p = new URLSearchParams();
  p.set('storage', storage);
  if (category) p.set('category', category);
  if (q) p.set('q', q);
  return '/fridge?' + p.toString();
}

export default async function FridgePage({
  searchParams,
}: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const rawStorage = first(sp.storage);
  const storage: Storage = (STORAGES as string[]).includes(rawStorage) ? (rawStorage as Storage) : 'fridge';
  const rawCat = first(sp.category);
  const category = (CATEGORIES as string[]).includes(rawCat) ? (rawCat as Category) : undefined;
  const q = first(sp.q).trim();

  const db = getDb();
  const today = todayISO();
  const items = listItems(db, { storage, category, q: q || undefined });
  const counts = Object.fromEntries(
    STORAGES.map((s) => [s, listItems(db, { storage: s, category, q: q || undefined }).length]),
  ) as Record<Storage, number>;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">冰箱</h1>

      <nav className="flex gap-2" aria-label="存放位置">
        {STORAGES.map((s) => (
          <Link
            key={s}
            href={href(s, category, q)}
            aria-current={s === storage ? 'page' : undefined}
            className={`flex min-h-11 flex-1 items-center justify-center rounded-xl border text-base ${
              s === storage ? 'border-orange-500 bg-orange-50 font-semibold text-orange-700' : 'border-stone-300 bg-white'
            }`}
          >
            {STORAGE_LABELS[s]} {counts[s]}
          </Link>
        ))}
      </nav>

      <FridgeSearch key={q} storage={storage} category={category} initialQ={q} />

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label="分类">
        {[undefined, ...CATEGORIES].map((c) => (
          <Link
            key={c ?? 'all'}
            href={href(storage, c, q)}
            className={`flex min-h-11 shrink-0 items-center rounded-full border px-4 text-base ${
              c === category ? 'border-orange-500 bg-orange-50 font-semibold text-orange-700' : 'border-stone-300 bg-white'
            }`}
          >
            {c ? CATEGORY_LABELS[c] : '全部'}
          </Link>
        ))}
      </div>

      {items.length === 0 ? (
        <p className="py-10 text-center text-stone-500">这里还空着，点 ＋添加 录一点吧</p>
      ) : (
        <ul className="space-y-3">
          {items.map((it) => (
            <ItemCard key={it.id} item={it} today={today} />
          ))}
        </ul>
      )}
    </div>
  );
}
