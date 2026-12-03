import { callJson } from './call-json';
import { modelFor, type JsonChat } from './chat';
import { shelfLifeAiSchema } from './schemas';
import { STORAGE_LABELS } from '@/lib/constants';
import type { Category, DateKind, Storage } from '@/lib/types';

const SYSTEM_PROMPT = `你是食品保存专家。用户给你一种食材名称和存放位置，请判断它的分类、在该存放位置下的保质天数，并只输出 json。

规则：
1. category 从以下取值里选一个：meat、poultry_egg、seafood、vegetable、fruit、soy、dairy、staple、cooked、drink、other。
2. shelfLifeDays 是在该存放位置下开封前后都安全的保守天数，1 到 3650 之间的整数。
3. dateKind：生鲜、熟食等容易变质的用 use_by；耐放的包装食品用 best_before。
4. emoji 填一个合适的表情。

输出格式示例（只输出这个 json，不要多余文字）：
{"category":"seafood","shelfLifeDays":2,"dateKind":"use_by","emoji":"🦐"}`;

export async function suggestShelfLifeAI(
  chat: JsonChat,
  name: string,
  storage: Storage,
): Promise<{ category: Category; shelfLifeDays: number; dateKind: DateKind; emoji: string }> {
  return callJson(
    chat,
    {
      model: modelFor('recommend'),
      maxTokens: 4000,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: `食材：${name}\n存放位置：${STORAGE_LABELS[storage]}\n请按 json 格式输出。` },
      ],
    },
    raw => shelfLifeAiSchema.parse(raw),
  );
}
