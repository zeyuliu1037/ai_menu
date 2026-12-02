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
    // '鸡胸肉'(3) beats '鸡肉'(2) as a substring
    expect(lookupShelfLife('鸡胸肉丝')?.names).toContain('鸡胸肉');
    // '五花肉'(3) beats '猪肉'(2)
    expect(lookupShelfLife('红烧五花肉')?.names).toContain('五花肉');
  });
  it('exact alias wins over substring matches', () => {
    // exact '鸡肉' (fridge 2) vs substring-only alternatives
    expect(lookupShelfLife('鸡肉')?.names).toContain('鸡肉');
    expect(lookupShelfLife('虾')?.category).toBe('seafood');
  });
  it('ties pick the shorter fridge life', () => {
    expect(lookupShelfLife('猪肉馅')?.days.fridge).toBe(1);
    expect(lookupShelfLife('鸡肉末')?.days.fridge).toBe(1);
    expect(lookupShelfLife('牛肉馅')?.days.fridge).toBe(1);
    expect(lookupShelfLife('羊肉馅')?.days.fridge).toBe(1);
  });
  it('chicken is poultry_egg like duck', () => {
    for (const n of ['鸡胸肉', '鸡腿', '鸡翅', '鸡肉']) expect(lookupShelfLife(n)?.category).toBe('poultry_egg');
  });
  it('does not treat egg dishes as raw eggs', () => {
    for (const n of ['蛋糕', '蛋挞', '蛋炒饭', '蛋饺', '蛋黄派']) {
      expect(lookupShelfLife(n)?.category).not.toBe('poultry_egg');
    }
    expect(lookupShelfLife('鸡蛋')?.days.fridge).toBe(30);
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
