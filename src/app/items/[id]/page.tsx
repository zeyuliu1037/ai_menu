import { notFound } from 'next/navigation';
import RetakePhoto from '@/components/RetakePhoto';
import ItemForm from '@/components/ItemForm';
import { updateItemAction } from '@/app/actions/items';
import { getDb } from '@/db';
import { getItem } from '@/db/items';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export default async function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  const id = /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(id) || id <= 0) notFound();
  const item = getItem(getDb(), id);
  if (!item) notFound();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">编辑食材</h1>
      <RetakePhoto id={id} photo={item.photo} emoji={item.emoji} />
      <ItemForm initial={item} onSubmit={updateItemAction.bind(null, id)} />
    </div>
  );
}
