'use client';

import { useEffect, useRef, useState } from 'react';
import { searchNamesAction, suggestAction } from '@/app/actions/items';
import type { NameHint } from '@/db/items';
import { CATEGORY_EMOJI, CATEGORY_LABELS, DATE_KIND_LABELS, STORAGE_LABELS, UNITS } from '@/lib/constants';
import { todayISO } from '@/lib/dates';
import type { Category, DateKind, Item, ItemInput, Storage } from '@/lib/types';

const inputCls =
  'min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base focus:border-orange-500 focus:outline-none';
const cardCls = 'rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200';
const labelCls = 'mb-1 block font-medium';
const CUSTOM = '__custom__';
const SOURCE_TEXT = { history: '按以往记录', table: '常见食材参考', ai: 'AI 估计' } as const;

type Touched = 'category' | 'unit' | 'dateKind' | 'emoji';

function Segmented<T extends string>({
  options, value, onChange,
}: { options: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-2">
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          aria-pressed={value === v}
          className={`min-h-11 flex-1 rounded-xl border text-base ${
            value === v ? 'border-orange-500 bg-orange-50 font-semibold text-orange-700' : 'border-stone-300 bg-white'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export default function ItemForm({
  initial,
  onSubmit,
}: {
  initial?: Item;
  onSubmit: (i: ItemInput) => Promise<{ error: string } | void>;
}) {
  const initUnit = initial?.unit ?? '';
  const unitIsCustom = initUnit !== '' && !UNITS.includes(initUnit);

  const [name, setName] = useState(initial?.name ?? '');
  const [category, setCategory] = useState<Category>(initial?.category ?? 'vegetable');
  const [storage, setStorage] = useState<Storage>(initial?.storage ?? 'fridge');
  const [quantity, setQuantity] = useState(initial?.quantity != null ? String(initial.quantity) : '');
  const [unitSel, setUnitSel] = useState(unitIsCustom ? CUSTOM : initUnit);
  const [customUnit, setCustomUnit] = useState(unitIsCustom ? initUnit : '');
  const [purchaseDate, setPurchaseDate] = useState(initial?.purchaseDate ?? todayISO());
  const [mode, setMode] = useState<'date' | 'days'>(initial && initial.shelfLifeDays === null ? 'date' : 'days');
  const [expiryDate, setExpiryDate] = useState(initial?.expiryDate ?? '');
  const [days, setDays] = useState(initial?.shelfLifeDays != null ? String(initial.shelfLifeDays) : '');
  const [dateKind, setDateKind] = useState<DateKind>(initial?.dateKind ?? 'use_by');
  const [emoji, setEmoji] = useState(initial?.emoji ?? CATEGORY_EMOJI[initial?.category ?? 'vegetable']);
  const [note, setNote] = useState(initial?.note ?? '');

  const [hints, setHints] = useState<NameHint[]>([]);
  const [suggesting, setSuggesting] = useState(false);
  const [source, setSource] = useState<keyof typeof SOURCE_TEXT | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Fields the user has edited themselves (or that came from an existing item) are never overwritten by suggestions.
  const touched = useRef<Set<Touched>>(new Set(initial ? ['category', 'unit', 'dateKind', 'emoji'] : []));
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchSeq = useRef(0);
  const suggestSeq = useRef(0);
  const submitLock = useRef(false);

  useEffect(() => () => { if (debounce.current) clearTimeout(debounce.current); }, []);

  function changeName(v: string) {
    setName(v);
    setSource(null);
    suggestSeq.current++;
    setSuggesting(false);
    if (debounce.current) clearTimeout(debounce.current);
    const q = v.trim();
    const seq = ++searchSeq.current;
    if (!q) { setHints([]); return; }
    debounce.current = setTimeout(async () => {
      try {
        const r = await searchNamesAction(q);
        if (seq === searchSeq.current) setHints(r);
      } catch {
        if (seq === searchSeq.current) setHints([]);
      }
    }, 300);
  }

  function changeCategory(c: Category) {
    touched.current.add('category');
    setCategory(c);
    if (!touched.current.has('emoji')) setEmoji(CATEGORY_EMOJI[c]);
  }

  function applyUnit(u: string | null) {
    if (!u) { setUnitSel(''); setCustomUnit(''); return; }
    if (UNITS.includes(u)) { setUnitSel(u); setCustomUnit(''); } else { setUnitSel(CUSTOM); setCustomUnit(u); }
  }

  function pickHint(h: NameHint) {
    searchSeq.current++;
    suggestSeq.current++;
    setSuggesting(false);
    setName(h.name);
    setHints([]);
    setCategory(h.category);
    setStorage(h.storage);
    applyUnit(h.unit);
    setEmoji(h.emoji || CATEGORY_EMOJI[h.category]);
    setDateKind(h.dateKind);
    if (h.shelfLifeDays != null) { setDays(String(h.shelfLifeDays)); setMode('days'); }
    setSource(null);
    touched.current = new Set(['category', 'unit', 'dateKind', 'emoji']);
  }

  async function runSuggest(forName: string, forStorage: Storage) {
    const seq = ++suggestSeq.current;
    setSuggesting(true);
    try {
      const s = await suggestAction(forName, forStorage);
      if (seq !== suggestSeq.current) return;
      if (s.source === 'none' || s.shelfLifeDays == null) { setSource(null); return; }
      setDays(String(s.shelfLifeDays));
      setSource(s.source);
      if (s.category && !touched.current.has('category')) {
        setCategory(s.category);
        if (!touched.current.has('emoji') && !s.emoji) setEmoji(CATEGORY_EMOJI[s.category]);
      }
      if (s.emoji && !touched.current.has('emoji')) setEmoji(s.emoji);
      if (s.unit && !touched.current.has('unit')) applyUnit(s.unit);
      if (s.dateKind && !touched.current.has('dateKind')) setDateKind(s.dateKind);
    } catch {
      if (seq === suggestSeq.current) setSource(null);
    } finally {
      if (seq === suggestSeq.current) setSuggesting(false);
    }
  }

  function onNameBlur() {
    setTimeout(() => setHints([]), 150);
    if (name.trim() && mode === 'days' && days.trim() === '') void runSuggest(name, storage);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitLock.current) return;
    submitLock.current = true;
    setSubmitting(true);
    setError(null);
    const release = () => { submitLock.current = false; setSubmitting(false); };
    const unit = unitSel === CUSTOM ? customUnit : unitSel;
    const input: ItemInput = {
      name,
      category,
      storage,
      quantity: quantity.trim() === '' ? null : Number(quantity),
      unit: unit.trim() === '' ? null : unit,
      purchaseDate,
      expiryDate: mode === 'date' ? (expiryDate || null) : null,
      shelfLifeDays: mode === 'days' ? (days.trim() === '' ? null : Number(days)) : null,
      dateKind,
      photo: initial?.photo ?? null,
      emoji,
      note: note.trim() === '' ? null : note,
    };
    try {
      const res = await onSubmit(input);
      if (res && 'error' in res) {
        setError(res.error);
        release();
      }
      // On success keep the form locked until navigation replaces the page.
    } catch {
      setError('保存失败，请再试一次');
      release();
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-700 ring-1 ring-red-200">
          {error}
        </p>
      )}

      <section className={cardCls}>
        <div className="relative">
          <label className="block">
            <span className={labelCls}>名称</span>
            <input
              value={name}
              onChange={(e) => changeName(e.target.value)}
              onBlur={onNameBlur}
              placeholder="比如 鸡腿、菠菜"
              autoComplete="off"
              className={inputCls}
            />
          </label>
          {hints.length > 0 && (
            <ul className="absolute inset-x-0 top-full z-10 mt-1 max-h-64 overflow-auto rounded-xl bg-white shadow-lg ring-1 ring-stone-200">
              {hints.map((h) => (
                <li key={h.name}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickHint(h)}
                    className="flex min-h-11 w-full items-center gap-2 px-3 text-left"
                  >
                    <span>{h.emoji}</span>
                    <span className="flex-1">{h.name}</span>
                    <span className="text-sm text-stone-500">{STORAGE_LABELS[h.storage]}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className={cardCls}>
        <label className="block">
          <span className={labelCls}>分类</span>
          <select value={category} onChange={(e) => changeCategory(e.target.value as Category)} className={inputCls}>
            {(Object.keys(CATEGORY_LABELS) as Category[]).map((c) => (
              <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
            ))}
          </select>
        </label>
      </section>

      <section className={cardCls}>
        <span className={labelCls}>存放位置</span>
        <Segmented
          options={(Object.keys(STORAGE_LABELS) as Storage[]).map((s): [Storage, string] => [s, STORAGE_LABELS[s]])}
          value={storage}
          onChange={(s) => {
            setStorage(s);
            if (name.trim() && mode === 'days' && days.trim() === '') void runSuggest(name, s);
          }}
        />
      </section>

      <section className={cardCls}>
        <div className="flex gap-3">
          <label className="flex-1">
            <span className={labelCls}>数量（可不填）</span>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className={inputCls}
            />
          </label>
          <label className="flex-1">
            <span className={labelCls}>单位</span>
            <select
              value={unitSel}
              onChange={(e) => { touched.current.add('unit'); setUnitSel(e.target.value); }}
              className={inputCls}
            >
              <option value="">不填</option>
              {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
              <option value={CUSTOM}>自定义…</option>
            </select>
          </label>
        </div>
        {unitSel === CUSTOM && (
          <input
            value={customUnit}
            onChange={(e) => setCustomUnit(e.target.value)}
            placeholder="输入单位，比如 碗"
            aria-label="自定义单位"
            className={`${inputCls} mt-3`}
          />
        )}
      </section>

      <section className={cardCls}>
        <label className="block">
          <span className={labelCls}>购买日期</span>
          <input
            type="date"
            value={purchaseDate}
            onChange={(e) => setPurchaseDate(e.target.value)}
            suppressHydrationWarning
            className={inputCls}
          />
        </label>
      </section>

      <section className={cardCls}>
        <span className={labelCls}>到期方式</span>
        <Segmented
          options={[['date', '填到期日'], ['days', '保质 N 天']] as [('date' | 'days'), string][]}
          value={mode}
          onChange={setMode}
        />
        {mode === 'date' ? (
          <input
            type="date"
            value={expiryDate}
            onChange={(e) => setExpiryDate(e.target.value)}
            aria-label="到期日"
            className={`${inputCls} mt-3`}
          />
        ) : (
          <div className="mt-3">
            <div className="flex items-center gap-2">
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="3650"
                value={days}
                onChange={(e) => { suggestSeq.current++; setSuggesting(false); setDays(e.target.value); setSource(null); }}
                aria-label="保质天数"
                placeholder="天数"
                className={inputCls}
              />
              <span className="shrink-0">天</span>
            </div>
            <p className="mt-1 min-h-5 text-sm text-stone-500" aria-live="polite">
              {suggesting ? '正在估算保质天数…' : source ? SOURCE_TEXT[source] : ''}
            </p>
          </div>
        )}
      </section>

      <section className={cardCls}>
        <span className={labelCls}>日期类型</span>
        <Segmented
          options={(Object.keys(DATE_KIND_LABELS) as DateKind[]).map((k): [DateKind, string] => [k, DATE_KIND_LABELS[k]])}
          value={dateKind}
          onChange={(k) => { touched.current.add('dateKind'); setDateKind(k); }}
        />
      </section>

      <section className={cardCls}>
        <label className="block">
          <span className={labelCls}>图标 emoji</span>
          <input
            value={emoji}
            maxLength={16}
            onChange={(e) => { touched.current.add('emoji'); setEmoji(e.target.value); }}
            className={inputCls}
          />
        </label>
      </section>

      <section className={cardCls}>
        <label className="block">
          <span className={labelCls}>备注</span>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={inputCls} />
        </label>
      </section>

      <button
        type="submit"
        disabled={submitting}
        className="min-h-12 w-full rounded-xl bg-orange-500 font-semibold text-white disabled:opacity-60"
      >
        {submitting ? '保存中…' : '保存'}
      </button>
    </form>
  );
}
