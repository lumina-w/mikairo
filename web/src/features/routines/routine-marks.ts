import type { RoutineMark } from '@/features/routines/routine-week';
import type { LocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';
import { writeLocal } from '@/shared/offline/outbox';

export interface MarkTarget {
  /** The version the item is in (`Routine.id`). */
  routine: string;
  item: string;
  local_date: LocalDate;
}

/**
 * Ticks or unticks an item of a routine on a day, with or without a connection (flow 23, step 5).
 * One mark per item and day: the row of that day is changed when this device has it.
 */
export async function markLocally(
  { routine, item, local_date }: MarkTarget,
  done: boolean,
  now: Date = new Date(),
): Promise<RoutineMark> {
  const stored = await db.routine_marks
    .where('[item+local_date]')
    .equals([item, local_date])
    .first();
  const mark: RoutineMark = {
    id: stored?.id ?? crypto.randomUUID(),
    routine,
    item,
    local_date,
    done,
    updated_at: now.toISOString(),
  };
  await writeLocal('routine_mark', 'upsert', mark, { ...mark });
  return mark;
}

const keyOf = (mark: Pick<RoutineMark, 'item' | 'local_date'>) => `${mark.item}:${mark.local_date}`;

/** Puts marks over others, one per item and day. */
export function mergeMarks(
  base: readonly RoutineMark[],
  over: readonly RoutineMark[],
): RoutineMark[] {
  const all = new Map(base.map((mark) => [keyOf(mark), mark]));
  for (const mark of over) all.set(keyOf(mark), mark);
  return [...all.values()];
}

/** The marks still in the outbox, which stay on top of what the API answers. */
export async function pendingMarks(): Promise<RoutineMark[]> {
  const entries = await db.outbox.where('entity').equals('routine_mark').toArray();
  return entries.map((entry) => entry.data as unknown as RoutineMark);
}
