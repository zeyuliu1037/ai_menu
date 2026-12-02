import { expect, it } from 'vitest';
import { expiryLabel, expiryStatus, isRecommendable } from '@/lib/expiry';
import type { DateKind, Storage } from '@/lib/types';

const T = '2026-12-02';
const mk = (expiryDate: string, dateKind: DateKind = 'use_by', storage: Storage = 'fridge') => ({ expiryDate, dateKind, storage });

it('use_by past → expired', () => {
  expect(expiryStatus(mk('2026-12-01'), T)).toBe('expired');
  expect(expiryLabel(mk('2026-12-01'), T)).toBe('已过期，建议丢弃');
  expect(isRecommendable(mk('2026-12-01'), T)).toBe(false);
});
it('best_before past ≤ 7 days → best_before_passed', () => {
  const i = mk('2026-11-25', 'best_before');
  expect(expiryStatus(i, T)).toBe('best_before_passed');
  expect(expiryLabel(i, T)).toBe('过了赏味期，尽快吃');
  expect(isRecommendable(i, T)).toBe(true);
});
it('best_before past > 7 days → stale', () => {
  const i = mk('2026-11-24', 'best_before');
  expect(expiryStatus(i, T)).toBe('stale');
  expect(expiryLabel(i, T)).toBe('过了赏味期很久，先检查再决定吃不吃');
  expect(isRecommendable(i, T)).toBe(false);
});
it('soon thresholds per storage', () => {
  expect(expiryStatus(mk('2026-12-04'), T)).toBe('soon');
  expect(expiryStatus(mk('2026-12-05'), T)).toBe('ok');
  expect(expiryStatus(mk('2026-12-04', 'use_by', 'pantry'), T)).toBe('soon');
  expect(expiryStatus(mk('2026-12-09', 'use_by', 'freezer'), T)).toBe('soon');
  expect(expiryStatus(mk('2026-12-10', 'use_by', 'freezer'), T)).toBe('ok');
});
it('day labels', () => {
  expect(expiryStatus(mk(T), T)).toBe('soon');
  expect(expiryLabel(mk(T), T)).toBe('今天到期');
  expect(expiryLabel(mk('2026-12-05'), T)).toBe('还剩 3 天');
});
