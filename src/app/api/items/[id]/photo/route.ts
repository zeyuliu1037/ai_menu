import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { getItem, updateItem } from '@/db/items';
import { savePhoto } from '@/lib/photos';
import { readImageUpload } from '@/lib/upload';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  const id = /^\d+$/.test(raw) ? Number(raw) : NaN;
  const db = getDb();
  if (!Number.isSafeInteger(id) || id <= 0 || !getItem(db, id)) {
    return NextResponse.json({ error: '找不到这个食材' }, { status: 404 });
  }
  const up = await readImageUpload(request);
  if (up instanceof NextResponse) return up;
  try {
    const photo = savePhoto(up.buf);
    updateItem(db, id, { photo });
    return NextResponse.json({ photo });
  } catch (err) {
    console.error('save photo failed', err);
    return NextResponse.json({ error: '保存照片失败，请再试一次' }, { status: 500 });
  }
}
