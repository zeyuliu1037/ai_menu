import { NextResponse } from 'next/server';
import { AiError, createDeepSeekChat } from '@/ai/chat';
import { recognizeFoodPhoto } from '@/ai/recognize';
import { savePhoto } from '@/lib/photos';
import { readImageUpload } from '@/lib/upload';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const up = await readImageUpload(request);
  if (up instanceof NextResponse) return up;
  const mime = up.type === 'image/png' || up.type === 'image/webp' ? up.type : 'image/jpeg';
  const dataUrl = `data:${mime};base64,${up.buf.toString('base64')}`;
  try {
    const items = await recognizeFoodPhoto(createDeepSeekChat(), dataUrl);
    const photo = savePhoto(up.buf);
    return NextResponse.json({ photo, items });
  } catch (err) {
    if (err instanceof AiError) return NextResponse.json({ error: err.message }, { status: 502 });
    console.error('recognize failed', err);
    return NextResponse.json({ error: '识别出错了，请再试一次' }, { status: 500 });
  }
}
