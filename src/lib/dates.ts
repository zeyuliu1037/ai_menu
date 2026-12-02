const pad = (n: number) => String(n).padStart(2, '0');

/** 本地时区的今天，格式 YYYY-MM-DD（不能用 toISOString，会变成 UTC 日期）。 */
export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parseUTC(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDays(iso: string, n: number): string {
  const d = new Date(parseUTC(iso) + n * 86_400_000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** to − from 的天数；按 UTC 零点计算，不受夏令时影响。 */
export function diffDays(from: string, to: string): number {
  return Math.round((parseUTC(to) - parseUTC(from)) / 86_400_000);
}

export function formatMonthDay(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${m}月${d}日`;
}
