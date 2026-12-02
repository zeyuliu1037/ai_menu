import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export function photosDir(): string {
  return path.join(process.env.DATA_DIR ?? 'data', 'photos');
}

export function savePhoto(buf: Buffer): string {
  const dir = photosDir();
  fs.mkdirSync(dir, { recursive: true });
  const name = `${crypto.randomUUID()}.jpg`;
  fs.writeFileSync(path.join(dir, name), buf);
  return name;
}

export function photoPath(file: string): string | null {
  if (!/^[0-9a-f-]{36}\.jpg$/.test(file)) return null;
  return path.join(photosDir(), file);
}
