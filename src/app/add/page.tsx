import Link from 'next/link';
import ItemForm from '@/components/ItemForm';
import { createItemAction } from '@/app/actions/items';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export default function AddPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">添加食材</h1>
      <Link
        href="/add/photo"
        className="flex min-h-16 items-center justify-center rounded-2xl bg-orange-500 text-lg font-semibold text-white shadow-sm"
      >
        📷 拍照录入
      </Link>
      <p className="text-center text-sm text-stone-500">或者手动填写</p>
      <ItemForm onSubmit={createItemAction} />
    </div>
  );
}
