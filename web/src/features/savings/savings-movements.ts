import type { components } from '@/shared/api/schema.gen';
import type { LocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';
import { writeLocal } from '@/shared/offline/outbox';

export type SavingsMovement = components['schemas']['SavingsMovement'];

export interface NewMovement {
  plan: string;
  /** Negative when money is taken out. */
  amount: number;
  local_date: LocalDate;
  note: string;
}

/**
 * Records a contribution or a withdrawal on this device and queues it, with or without a connection
 * (flow 24, decision 12). Each one has its own id, so two devices add up.
 */
export async function recordLocally(
  { plan, amount, local_date, note }: NewMovement,
  now: Date = new Date(),
): Promise<SavingsMovement> {
  const at = now.toISOString();
  const row: SavingsMovement = {
    id: crypto.randomUUID(),
    plan,
    amount,
    local_date,
    note: note.trim() || null,
    created_at: at,
    updated_at: at,
  };
  await writeLocal('savings_movement', 'upsert', row, {
    id: row.id,
    plan,
    amount,
    local_date,
    note: row.note,
    updated_at: at,
  });
  return row;
}

/** The movements still in the outbox, which the API does not count yet. */
export async function pendingMovements(): Promise<SavingsMovement[]> {
  const entries = await db.outbox.where('entity').equals('savings_movement').toArray();
  return entries.map((entry) => ({
    ...(entry.data as unknown as Omit<SavingsMovement, 'created_at'>),
    created_at: entry.created_at,
  }));
}

/** Forgets a movement that never reached the server. False when it is no longer waiting. */
export async function forgetPending(movement: SavingsMovement): Promise<boolean> {
  const waiting = await db.outbox
    .where('[entity+id]')
    .equals(['savings_movement', movement.id])
    .first();
  if (!waiting?.created) return false;
  await writeLocal('savings_movement', 'delete', movement);
  return true;
}

export const newestFirst = (a: SavingsMovement, b: SavingsMovement) =>
  b.local_date.localeCompare(a.local_date) || b.created_at.localeCompare(a.created_at);
