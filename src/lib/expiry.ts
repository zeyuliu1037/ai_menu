import { diffDays } from '@/lib/dates';
import type { ExpiryStatus, Item } from '@/lib/types';

type ExpiryInput = Pick<Item, 'expiryDate' | 'dateKind' | 'storage'>;

const STALE_AFTER_DAYS = 7;

export function daysLeft(i: ExpiryInput, today: string): number {
  return diffDays(today, i.expiryDate);
}

export function expiryStatus(i: ExpiryInput, today: string): ExpiryStatus {
  const left = daysLeft(i, today);
  if (left < 0) {
    if (i.dateKind === 'use_by') return 'expired';
    return left >= -STALE_AFTER_DAYS ? 'best_before_passed' : 'stale';
  }
  const soonWithin = i.storage === 'freezer' ? 7 : 2;
  return left <= soonWithin ? 'soon' : 'ok';
}

export function expiryLabel(i: ExpiryInput, today: string): string {
  switch (expiryStatus(i, today)) {
    case 'expired':
      return '已过期，建议丢弃';
    case 'best_before_passed':
      return '过了赏味期，尽快吃';
    case 'stale':
      return '过了赏味期很久，先检查再决定吃不吃';
    default: {
      const left = daysLeft(i, today);
      return left === 0 ? '今天到期' : `还剩 ${left} 天`;
    }
  }
}

export function isRecommendable(i: ExpiryInput, today: string): boolean {
  const s = expiryStatus(i, today);
  return s !== 'expired' && s !== 'stale';
}
