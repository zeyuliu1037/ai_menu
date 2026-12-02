import { describe, it, expect } from 'vitest';
import { normalizeUnit, initialDeduction, formatQty } from '@/lib/units';

describe('units', () => {
  it('normalizes units', () => {
    expect(normalizeUnit(' 克 ')).toBe('g');
    expect(normalizeUnit('公斤')).toBe('kg');
    expect(normalizeUnit('千克')).toBe('kg');
    expect(normalizeUnit('毫升')).toBe('ml');
    expect(normalizeUnit('KG')).toBe('kg');
    expect(normalizeUnit('把')).toBe('把');
    expect(normalizeUnit(null)).toBeNull();
    expect(normalizeUnit('')).toBeNull();
    expect(normalizeUnit('   ')).toBeNull();
  });
  it('initial deduction', () => {
    expect(initialDeduction({ amount: 150, unit: '克' }, { unit: 'g' })).toBe(150);
    expect(initialDeduction({ amount: 150, unit: 'g' }, { unit: '把' })).toBeNull();
    expect(initialDeduction({ amount: null, unit: 'g' }, { unit: 'g' })).toBeNull();
    expect(initialDeduction({ amount: 2, unit: null }, { unit: null })).toBeNull();
  });
  it('formatQty rounds to 2 decimals without trailing zeros', () => {
    expect(formatQty(0.09999999999999998)).toBe('0.1');
    expect(formatQty(2)).toBe('2');
    expect(formatQty(1.5)).toBe('1.5');
    expect(formatQty(0.333333)).toBe('0.33');
    expect(formatQty(8.3e-17)).toBe('0');
  });
});
