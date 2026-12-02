const UNIT_ALIASES: Record<string, string> = {
  克: 'g',
  千克: 'kg',
  公斤: 'kg',
  毫升: 'ml',
};

export function normalizeUnit(u: string | null): string | null {
  if (u == null) return null;
  const t = u.trim().toLowerCase();
  if (!t) return null;
  return UNIT_ALIASES[t] ?? t;
}

export function initialDeduction(
  ing: { amount: number | null; unit: string | null },
  item: { unit: string | null },
): number | null {
  if (ing.amount == null) return null;
  const a = normalizeUnit(ing.unit);
  const b = normalizeUnit(item.unit);
  return a !== null && a === b ? ing.amount : null;
}
