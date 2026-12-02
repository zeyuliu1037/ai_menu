'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getDb } from '@/db';
import { CookError, cookPlan } from '@/services/cook';
import type { Deduction } from '@/lib/types';

const posInt = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n > 0;

function validDeductions(ds: unknown): ds is Deduction[] {
  return (
    Array.isArray(ds) &&
    ds.every(
      (d) =>
        d != null &&
        typeof d === 'object' &&
        posInt((d as Deduction).itemId) &&
        ((d as Deduction).amount === null ||
          (typeof (d as Deduction).amount === 'number' &&
            Number.isFinite((d as Deduction).amount) &&
            ((d as Deduction).amount as number) >= 0)) &&
        typeof (d as Deduction).usedUp === 'boolean',
    )
  );
}

export async function cookAction(planId: number, ds: Deduction[]): Promise<{ error: string }> {
  if (!posInt(planId) || !validDeductions(ds)) return { error: '参数不对' };
  try {
    cookPlan(getDb(), planId, ds);
  } catch (err) {
    if (err instanceof CookError) return { error: err.message };
    console.error('记录做饭失败', err);
    return { error: '记录失败，请再试一次' };
  }
  revalidatePath('/');
  revalidatePath('/fridge');
  revalidatePath('/history');
  redirect('/');
}
