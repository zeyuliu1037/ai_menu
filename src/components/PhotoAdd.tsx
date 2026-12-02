'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { createItemsAction } from '@/app/actions/items';
import { CATEGORY_EMOJI, CATEGORY_LABELS, DATE_KIND_LABELS, STORAGE_LABELS, UNITS } from '@/lib/constants';
import { compressImage } from '@/lib/compress-image';
import { todayISO } from '@/lib/dates';
import type { Category, DateKind, ItemInput, RecognizedItem, Storage } from '@/lib/types';

const inputCls =
  'min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base focus:border-orange-500 focus:outline-none';
const cardCls = 'rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200';
const labelCls = 'mb-1 block text-sm font-medium text-stone-600';
const NOTHING = '没认出食材，可以换个角度再拍，或者改成手动录入';

interface Row {
  key: number;
  checked: boolean;
  fromAi: boolean;
  name: string;
  category: Category;
  storage: Storage;
  quantity: string;
  unit: string;
  mode: 'date' | 'days';
  expiryDate: string;
  days: string;
  dateKind: DateKind;
  emoji: string;
}

type Phase =
  | { kind: 'pick' }
  | { kind: 'busy' }
  | { kind: 'fail'; message: string }
  | { kind: 'confirm'; photo: string; aiCount: number };

function fromRecognized(r: RecognizedItem, key: number): Row {
  return {
    key,
    checked: true,
    fromAi: true,
    name: r.name,
    category: r.category,
    storage: r.storage,
    quantity: r.quantity != null ? String(r.quantity) : '',
    unit: r.unit ?? '',
    mode: r.printedExpiryDate ? 'date' : 'days',
    expiryDate: r.printedExpiryDate ?? '',
    days: r.shelfLifeDays != null ? String(r.shelfLifeDays) : '',
    dateKind: r.dateKind,
    emoji: r.emoji,
  };
}

function blankRow(key: number): Row {
  return {
    key, checked: true, fromAi: false, name: '', category: 'other', storage: 'fridge', quantity: '', unit: '',
    mode: 'days', expiryDate: '', days: '', dateKind: 'use_by', emoji: CATEGORY_EMOJI.other,
  };
}

function Segmented<T extends string>({
  options, value, onChange, label,
}: { options: [T, string][]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="flex gap-2" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          aria-pressed={value === v}
          className={`min-h-11 flex-1 rounded-xl border text-base ${
            value === v ? 'border-orange-500 bg-orange-50 font-semibold text-orange-700' : 'border-stone-300 bg-white'
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export default function PhotoAdd() {
  const fileRef = useRef<HTMLInputElement>(null);
  const nextKey = useRef(0);
  const submitLock = useRef(false);
  const [phase, setPhase] = useState<Phase>({ kind: 'pick' });
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function openPicker() {
    if (fileRef.current) {
      fileRef.current.value = '';
      fileRef.current.click();
    }
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhase({ kind: 'busy' });
    setError(null);
    try {
      let small: File;
      try {
        small = await compressImage(file);
      } catch {
        setPhase({ kind: 'fail', message: '图片处理失败，换一张试试' });
        return;
      }
      const fd = new FormData();
      fd.append('image', small, 'photo.jpg');
      const res = await fetch('/api/recognize', { method: 'POST', body: fd });
      if (!res.ok) {
        let message = '识别失败，请再试一次';
        try {
          const body = await res.json();
          if (body && typeof body.error === 'string') message = body.error;
        } catch { /* keep generic message */ }
        setPhase({ kind: 'fail', message });
        return;
      }
      const data = (await res.json()) as { photo: string; items: RecognizedItem[] };
      if (!Array.isArray(data.items) || data.items.length === 0) {
        setPhase({ kind: 'fail', message: NOTHING });
        return;
      }
      setRows(data.items.map((r) => fromRecognized(r, nextKey.current++)));
      setPhase({ kind: 'confirm', photo: data.photo, aiCount: data.items.length });
    } catch {
      setPhase({ kind: 'fail', message: '识别失败，请检查网络后再试一次' });
    }
  }

  function patch(key: number, p: Partial<Row>) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));
  }

  async function submit() {
    if (phase.kind !== 'confirm' || submitLock.current) return;
    const chosen = rows.filter((r) => r.checked);
    if (chosen.length === 0) { setError('请至少勾选一项'); return; }
    submitLock.current = true;
    setSubmitting(true);
    setError(null);
    const today = todayISO();
    const inputs: ItemInput[] = chosen.map((r) => ({
      name: r.name,
      category: r.category,
      storage: r.storage,
      quantity: r.quantity.trim() === '' ? null : Number(r.quantity),
      unit: r.unit.trim() === '' ? null : r.unit,
      purchaseDate: today,
      expiryDate: r.mode === 'date' ? (r.expiryDate || null) : null,
      shelfLifeDays: r.mode === 'days' ? (r.days.trim() === '' ? null : Number(r.days)) : null,
      dateKind: r.dateKind,
      photo: phase.aiCount === 1 && r.fromAi ? phase.photo : null,
      emoji: r.emoji,
      note: null,
    }));
    try {
      const res = await createItemsAction(inputs);
      if (res && 'error' in res) {
        setError(res.error);
        submitLock.current = false;
        setSubmitting(false);
      }
      // On success the redirect replaces the page; stay locked.
    } catch {
      setError('保存失败，请再试一次');
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  const fileInput = (
    <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={onFile} className="hidden" />
  );

  if (phase.kind === 'pick') {
    return (
      <div className="space-y-4">
        {fileInput}
        <button
          type="button"
          onClick={openPicker}
          className="flex min-h-40 w-full flex-col items-center justify-center gap-2 rounded-2xl bg-orange-500 text-2xl font-semibold text-white shadow-sm"
        >
          <span className="text-5xl">📷</span>
          拍一张
        </button>
        <p className="text-center text-sm text-stone-500">拍一袋菜的合照，或者购物小票，AI 会帮你识别</p>
        <Link href="/add" className="block text-center text-orange-600 underline">改成手动录入</Link>
      </div>
    );
  }

  if (phase.kind === 'busy') {
    return (
      <div role="status" className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-2xl bg-white shadow-sm ring-1 ring-stone-200">
        {fileInput}
        <span className="text-4xl">🔍</span>
        <span className="text-lg">识别中…</span>
      </div>
    );
  }

  if (phase.kind === 'fail') {
    return (
      <div className="space-y-4">
        {fileInput}
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-700 ring-1 ring-red-200">{phase.message}</p>
        <Link href="/add" className="flex min-h-12 items-center justify-center rounded-xl border border-stone-300 bg-white font-medium">
          手动录入
        </Link>
        <button type="button" onClick={openPicker} className="min-h-12 w-full rounded-xl bg-orange-500 font-semibold text-white">
          再拍一张
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {fileInput}
      <p className="text-sm text-stone-500">
        {phase.aiCount === 1 ? '识别到 1 样食材，已用这张照片作图片。' : `识别到 ${phase.aiCount} 样食材。`}
        取消勾选的不会入库，可以直接修改。
      </p>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-700 ring-1 ring-red-200">{error}</p>
      )}
      {rows.map((r, idx) => {
        const units = r.unit && !UNITS.includes(r.unit) ? [...UNITS, r.unit] : UNITS;
        return (
          <section key={r.key} className={`${cardCls} space-y-3 ${r.checked ? '' : 'opacity-50'}`}>
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={r.checked}
                onChange={(e) => patch(r.key, { checked: e.target.checked })}
                aria-label={`入库第 ${idx + 1} 项`}
                className="size-6 shrink-0 accent-orange-500"
              />
              <input
                value={r.emoji}
                maxLength={16}
                onChange={(e) => patch(r.key, { emoji: e.target.value })}
                aria-label="图标 emoji"
                className={`${inputCls.replace('w-full', 'w-16')} shrink-0 px-1 text-center`}
              />
              <input
                value={r.name}
                onChange={(e) => patch(r.key, { name: e.target.value })}
                placeholder="名称"
                aria-label="名称"
                className={`${inputCls.replace('w-full', 'min-w-0 flex-1')}`}
              />
            </div>
            <label className="block">
              <span className={labelCls}>分类</span>
              <select
                value={r.category}
                onChange={(e) => patch(r.key, { category: e.target.value as Category })}
                className={inputCls}
              >
                {(Object.keys(CATEGORY_LABELS) as Category[]).map((c) => (
                  <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
                ))}
              </select>
            </label>
            <div>
              <span className={labelCls}>存放位置</span>
              <Segmented
                label="存放位置"
                options={(Object.keys(STORAGE_LABELS) as Storage[]).map((s): [Storage, string] => [s, STORAGE_LABELS[s]])}
                value={r.storage}
                onChange={(s) => patch(r.key, { storage: s })}
              />
            </div>
            <div className="flex gap-3">
              <label className="flex-1">
                <span className={labelCls}>数量</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={r.quantity}
                  onChange={(e) => patch(r.key, { quantity: e.target.value })}
                  className={inputCls}
                />
              </label>
              <label className="flex-1">
                <span className={labelCls}>单位</span>
                <select value={r.unit} onChange={(e) => patch(r.key, { unit: e.target.value })} className={inputCls}>
                  <option value="">不填</option>
                  {units.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </label>
            </div>
            <div>
              <span className={labelCls}>到期方式</span>
              <Segmented
                label="到期方式"
                options={[['date', '填到期日'], ['days', '保质 N 天']] as [('date' | 'days'), string][]}
                value={r.mode}
                onChange={(m) => patch(r.key, { mode: m })}
              />
              {r.mode === 'date' ? (
                <input
                  type="date"
                  value={r.expiryDate}
                  onChange={(e) => patch(r.key, { expiryDate: e.target.value })}
                  aria-label="到期日"
                  className={`${inputCls} mt-3`}
                />
              ) : (
                <div className="mt-3 flex items-center gap-2">
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max="3650"
                    value={r.days}
                    onChange={(e) => patch(r.key, { days: e.target.value })}
                    aria-label="保质天数"
                    placeholder="天数"
                    className={inputCls}
                  />
                  <span className="shrink-0">天</span>
                </div>
              )}
            </div>
            <div>
              <span className={labelCls}>日期类型</span>
              <Segmented
                label="日期类型"
                options={(Object.keys(DATE_KIND_LABELS) as DateKind[]).map((k): [DateKind, string] => [k, DATE_KIND_LABELS[k]])}
                value={r.dateKind}
                onChange={(k) => patch(r.key, { dateKind: k })}
              />
            </div>
          </section>
        );
      })}
      <button
        type="button"
        onClick={() => setRows((rs) => [...rs, blankRow(nextKey.current++)])}
        disabled={submitting}
        className="min-h-12 w-full rounded-xl border border-dashed border-stone-400 bg-white font-medium disabled:opacity-60"
      >
        ＋手动补一项
      </button>
      <button
        type="button"
        onClick={submit}
        disabled={submitting}
        className="min-h-12 w-full rounded-xl bg-orange-500 font-semibold text-white disabled:opacity-60"
      >
        {submitting ? '入库中…' : '全部入库'}
      </button>
      <button type="button" onClick={openPicker} disabled={submitting} className="min-h-11 w-full text-stone-600 underline">
        重新拍一张
      </button>
    </div>
  );
}
