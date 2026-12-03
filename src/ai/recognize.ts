import { callJson } from './call-json';
import { modelFor, type JsonChat } from './chat';
import { recognitionSchema } from './schemas';
import { CATEGORY_EMOJI } from '@/lib/constants';
import type { RecognizedItem } from '@/lib/types';

export const RECOGNIZE_SYSTEM_PROMPT = `你是一个冰箱食材登记助手。用户会给你一张食材照片或购物小票，请识别其中的食材，并只输出 json。

规则：
1. 列出照片或小票里所有的食材，名称统一输出中文（外文标签或日文小票请翻译成中文）。
2. 米、面、油、盐、酱油、醋、糖等调料和主食干货不要列出来。
3. storage（存放位置）从 fridge（冷藏）、freezer（冷冻）、pantry（常温）里选一个。
4. category 从以下取值里选一个：meat（猪牛羊肉）、poultry_egg（禽肉和蛋）、seafood（海鲜）、vegetable（蔬菜）、fruit（水果）、soy（豆制品）、dairy（奶制品）、staple（面包米面制品）、cooked（熟食）、drink（饮料）、other（其他）。
5. 包装上印有日期时，printedExpiryDate 填 YYYY-MM-DD 格式；日期标签的对应关系：Use by、消費期限、保质期 → dateKind 填 use_by；Best by、Best before、賞味期限 → dateKind 填 best_before。
6. 没有印刷日期的，printedExpiryDate 填 null，dateKind 用 use_by，并按存放位置估一个合理的 shelfLifeDays（天数，整数）。
7. 数量和单位看不清时，quantity 和 unit 填 null。emoji 填一个合适的表情。
8. 照片里没有食材时，items 返回空数组。

输出格式示例（只输出这个 json，不要多余文字）：
{"items":[{"name":"牛奶","category":"dairy","storage":"fridge","quantity":1,"unit":"盒","shelfLifeDays":null,"printedExpiryDate":"2026-12-10","dateKind":"best_before","emoji":"🥛"}]}`;

export async function recognizeFoodPhoto(chat: JsonChat, imageDataUrl: string): Promise<RecognizedItem[]> {
  const { items } = await callJson(
    chat,
    {
      model: modelFor('vision'),
      maxTokens: 16000,
      timeoutMs: 90_000,
      messages: [
        { role: 'system', content: RECOGNIZE_SYSTEM_PROMPT },
        {
          role: 'user',
          content: [
            { type: 'text', text: '请识别这张图片里的食材，按 json 格式输出。' },
            { type: 'image_url', image_url: { url: imageDataUrl } },
          ],
        },
      ],
    },
    raw => recognitionSchema.parse(raw),
  );
  return items.map(i => ({ ...i, emoji: i.emoji.trim() || CATEGORY_EMOJI[i.category] }));
}
