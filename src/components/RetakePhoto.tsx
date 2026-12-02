'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { compressImage } from '@/lib/compress-image';

export default function RetakePhoto({ id, photo, emoji }: { id: number; photo: string | null; emoji: string }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || busy) return;
    setBusy(true);
    setError(null);
    try {
      let small: File;
      try {
        small = await compressImage(file);
      } catch {
        setError('图片处理失败，换一张试试');
        return;
      }
      const fd = new FormData();
      fd.append('image', small, 'photo.jpg');
      const res = await fetch(`/api/items/${id}/photo`, { method: 'POST', body: fd });
      if (!res.ok) {
        let message = '上传失败，请再试一次';
        try {
          const body = await res.json();
          if (body && typeof body.error === 'string') message = body.error;
        } catch { /* keep generic message */ }
        setError(message);
        return;
      }
      router.refresh();
    } catch {
      setError('上传失败，请检查网络后再试一次');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={'/photos/' + photo} alt="" className="size-16 shrink-0 rounded-xl object-cover" />
      ) : (
        <span className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-3xl">{emoji}</span>
      )}
      <div className="flex-1">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => { void onFile(e); e.target.value = ''; }}
          className="hidden"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className="min-h-11 rounded-xl border border-stone-300 bg-white px-3 text-base disabled:opacity-50"
        >
          {busy ? '上传中…' : '📷 重拍照片'}
        </button>
        {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      </div>
    </div>
  );
}
