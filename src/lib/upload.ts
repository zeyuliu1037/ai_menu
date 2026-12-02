import { NextResponse } from 'next/server';

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

export type ImageUpload = { buf: Buffer; type: string };

/** Reads the `image` field of a multipart request; returns a ready error response when it is unusable. */
export async function readImageUpload(request: Request): Promise<ImageUpload | NextResponse> {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: '请上传图片' }, { status: 400 });
  }
  const file = form.get('image');
  if (!(file instanceof File) || !file.type.startsWith('image/')) {
    return NextResponse.json({ error: '请上传图片' }, { status: 400 });
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: '图片太大了' }, { status: 413 });
  }
  return { buf: Buffer.from(await file.arrayBuffer()), type: file.type };
}
