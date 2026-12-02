import type { ItemInput } from '@/lib/types';

export const base = (o: Partial<ItemInput> = {}): ItemInput => ({
  name: '鸡腿',
  category: 'poultry_egg',
  storage: 'fridge',
  quantity: 2,
  unit: '个',
  purchaseDate: '2026-12-02',
  expiryDate: null,
  shelfLifeDays: 2,
  dateKind: 'use_by',
  photo: null,
  emoji: '',
  note: null,
  ...o,
});

import type { JsonChat, JsonChatRequest } from '@/ai/chat';

export const fake = (...outs: (string | null | Error)[]) => {
  const calls: JsonChatRequest[] = [];
  const chat: JsonChat = async req => {
    calls.push(req);
    const o = outs[Math.min(calls.length - 1, outs.length - 1)];
    if (o instanceof Error) throw o;
    return o;
  };
  return { chat, calls };
};
