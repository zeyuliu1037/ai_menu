import fs from 'node:fs';
import { photoPath } from '@/lib/photos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const p = photoPath(file);
  if (!p || !fs.existsSync(p)) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(fs.readFileSync(p)), {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable' },
  });
}
