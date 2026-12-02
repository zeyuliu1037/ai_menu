import { afterEach, expect, it, vi } from 'vitest';
import { addDays, diffDays, formatMonthDay, todayISO } from '@/lib/dates';

afterEach(() => vi.useRealTimers());

it('todayISO uses local date late at night', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 2, 23, 30));
  expect(todayISO()).toBe('2026-12-02');
  vi.setSystemTime(new Date(2026, 11, 3, 0, 30));
  expect(todayISO()).toBe('2026-12-03');
});
it('addDays crosses year end', () => expect(addDays('2026-12-30', 3)).toBe('2027-01-02'));
it('diffDays ignores DST', () => expect(diffDays('2026-03-07', '2026-03-09')).toBe(2));
it('formatMonthDay', () => expect(formatMonthDay('2026-12-02')).toBe('12月2日'));
