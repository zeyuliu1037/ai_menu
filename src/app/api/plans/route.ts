import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { createDeepSeekChat } from '@/ai/chat';
import { todayISO } from '@/lib/dates';
import { getToday } from '@/services/plans';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const data = await getToday({ db: getDb(), chat: () => createDeepSeekChat() }, todayISO());
  return NextResponse.json(data);
}
