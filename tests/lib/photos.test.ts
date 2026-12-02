import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { photoPath, savePhoto } from '@/lib/photos';

let dir: string;
const old = process.env.DATA_DIR;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'photos-'));
  process.env.DATA_DIR = dir;
});
afterEach(() => {
  if (old === undefined) delete process.env.DATA_DIR;
  else process.env.DATA_DIR = old;
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('photos', () => {
  it('photoPath rejects traversal', () => {
    expect(photoPath('../app.db')).toBeNull();
    expect(photoPath('..%2Fapp.db')).toBeNull();
    expect(photoPath('nope.jpg')).toBeNull();
    expect(photoPath('3f2b8c1e-1d2a-4b5c-9e8f-0a1b2c3d4e5f.jpg')).toMatch(/photos[\\/].+\.jpg$/);
  });
  it('savePhoto writes a uuid.jpg under DATA_DIR/photos', () => {
    const buf = Buffer.from([1, 2, 3]);
    const name = savePhoto(buf);
    expect(name).toMatch(/^[0-9a-f-]{36}\.jpg$/);
    const p = photoPath(name)!;
    expect(p.startsWith(path.join(dir, 'photos'))).toBe(true);
    expect(fs.readFileSync(p)).toEqual(buf);
  });
});
