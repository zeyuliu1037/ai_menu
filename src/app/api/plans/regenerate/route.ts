import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { AiError, createDeepSeekChat } from '@/ai/chat';
import { SLOT_ORDER } from '@/lib/constants';
import { todayISO } from '@/lib/dates';
import type { MealSlot } from '@/lib/types';
import { regeneratePlan } from '@/services/plans';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  let slot: unknown;
  try {
    slot = ((await req.json()) as { slot?: unknown } | null)?.slot;
  } catch {
    slot = undefined;
  }
  if (typeof slot !== 'string' || !SLOT_ORDER.includes(slot as MealSlot)) {
    return NextResponse.json({ error: '参数不对' }, { status: 400 });
  }
  try {
    const view = await regeneratePlan({ db: getDb(), chat: () => createDeepSeekChat() }, todayISO(), slot as MealSlot);
    return NextResponse.json(view);
  } catch (e) {
    if (e instanceof AiError) return NextResponse.json({ error: e.message }, { status: 409 });
    throw e;
  }
}
