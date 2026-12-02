import { describe, it, expect } from 'vitest';
import { lookupShelfLife, thawedDays, SHELF_LIFE_TABLE } from '@/lib/shelf-life';

describe('shelf life', () => {
  it('looks up by exact alias and by substring', () => {
    expect(lookupShelfLife('鸡胸肉')?.days).toEqual({ fridge: 2, freezer: 90 });
    expect(lookupShelfLife('冷冻鸡胸肉')?.names).toContain('鸡胸肉');
    expect(lookupShelfLife('外星水果')).toBeNull();
  });
  it('trims input and rejects empty names', () => {
    expect(lookupShelfLife('  鸡蛋 ')?.category).toBe('poultry_egg');
    expect(lookupShelfLife('')).toBeNull();
    expect(lookupShelfLife('   ')).toBeNull();
  });
  it('prefers the longest matching alias', () => {
    expect(lookupShelfLife('猪肉')?.category).toBe('meat');
    expect(lookupShelfLife('鸡胸肉丝')?.names).toContain('鸡胸肉');
  });
  it('has a reasonably sized table with sane entries', () => {
    expect(SHELF_LIFE_TABLE.length).toBeGreaterThanOrEqual(35);
    for (const e of SHELF_LIFE_TABLE) {
      expect(e.names.length).toBeGreaterThan(0);
      expect(Object.keys(e.days).length).toBeGreaterThan(0);
    }
  });
  it('thawed days by category', () => {
    expect([thawedDays('meat'), thawedDays('seafood'), thawedDays('vegetable')]).toEqual([1, 1, 2]);
    expect(thawedDays('poultry_egg')).toBe(1);
  });
});
