import { describe, expect, it } from 'vitest';
import { toNewItem } from '@/lib/item-input';
import { base } from '../helpers';

describe('itemInputSchema hardening', () => {
  it('rejects bad purchase dates', () => {
    for (const d of ['tomorrow', '2026-13-01', '2026-02-30', '2026-1-1', '']) {
      expect(() => toNewItem(base({ purchaseDate: d }))).toThrow('购买日期格式不对');
    }
  });
  it('rejects bad expiry dates', () => {
    expect(() => toNewItem(base({ expiryDate: 'soon', shelfLifeDays: null }))).toThrow('到期日格式不对');
  });
  it('bounds shelfLifeDays to integers 1..3650', () => {
    for (const n of [0, -1, 1.5, 3651]) expect(() => toNewItem(base({ shelfLifeDays: n }))).toThrow('保质天数要在 1 到 3650 之间');
    expect(toNewItem(base({ shelfLifeDays: 3650 })).shelfLifeDays).toBe(3650);
  });
  it('trims unit/note/photo, blank → null', () => {
    const v = toNewItem(base({ unit: '  ', note: ' hi ', photo: '' }));
    expect(v.unit).toBeNull();
    expect(v.note).toBe('hi');
    expect(v.photo).toBeNull();
    expect(toNewItem(base({ unit: ' 盒 ' })).unit).toBe('盒');
  });
  it('caps emoji length', () => {
    expect(() => toNewItem(base({ emoji: 'x'.repeat(17) }))).toThrow();
  });
  it('photo must be null or a uuid.jpg filename', () => {
    expect(toNewItem(base({ photo: '123e4567-e89b-12d3-a456-426614174000.jpg' })).photo).toBe('123e4567-e89b-12d3-a456-426614174000.jpg');
    expect(toNewItem(base({ photo: null })).photo).toBeNull();
    expect(() => toNewItem(base({ photo: '../../etc/passwd' }))).toThrow('照片文件名不对');
    expect(() => toNewItem(base({ photo: 'x.jpg' }))).toThrow('照片文件名不对');
  });
});
