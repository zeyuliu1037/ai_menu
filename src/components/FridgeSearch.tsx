'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { Category, Storage } from '@/lib/types';

export default function FridgeSearch({
  storage, category, initialQ,
}: { storage: Storage; category?: Category; initialQ: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initialQ);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Last q this component pushed to the URL; a differing initialQ means an external change (e.g. back navigation).
  const sent = useRef(initialQ.trim());

  useEffect(() => {
    if (initialQ.trim() !== sent.current) {
      sent.current = initialQ.trim();
      setValue(initialQ);
    }
  }, [initialQ]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function change(v: string) {
    setValue(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      sent.current = v.trim();
      const p = new URLSearchParams();
      p.set('storage', storage);
      if (category) p.set('category', category);
      if (v.trim()) p.set('q', v.trim());
      router.replace('/fridge?' + p.toString());
    }, 300);
  }

  return (
    <input
      type="search"
      value={value}
      onChange={(e) => change(e.target.value)}
      placeholder="搜索食材"
      aria-label="搜索食材"
      className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-base focus:border-orange-500 focus:outline-none"
    />
  );
}
