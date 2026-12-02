import { expiryLabel, expiryStatus } from '@/lib/expiry';
import type { ExpiryStatus, Item } from '@/lib/types';

const COLORS: Record<ExpiryStatus, string> = {
  expired: 'bg-red-100 text-red-700',
  stale: 'bg-red-100 text-red-700',
  best_before_passed: 'bg-orange-100 text-orange-700',
  soon: 'bg-yellow-100 text-yellow-800',
  ok: 'bg-stone-100 text-stone-600',
};

export default function ExpiryBadge({ item, today }: { item: Item; today: string }) {
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-sm ${COLORS[expiryStatus(item, today)]}`}>
      {expiryLabel(item, today)}
    </span>
  );
}
