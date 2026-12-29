import type { components } from '@/shared/api/schema.gen';
import type { LocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';
import { writeLocal } from '@/shared/offline/outbox';

type Schemas = components['schemas'];
export type TodayMeasure = Schemas['TodayMeasure'];
type ObjectiveReading = Schemas['ObjectiveReading'];

export interface NewReading {
  objective: string;
  local_date: LocalDate;
  value: number;
  note: string;
}

/**
 * Records the value of a day of an objective on this device and queues it, with or without a
 * connection (flow 27, decision 9). There is one per day: a second one replaces the first.
 */
export async function recordMeasureLocally(
  { objective, local_date, value, note }: NewReading,
  now: Date = new Date(),
): Promise<ObjectiveReading> {
  const at = now.toISOString();
  const same = await db.objective_readings
    .where('objective')
    .equals(objective)
    .filter((row) => row.local_date === local_date)
    .first();
  const row: ObjectiveReading = {
    id: same?.id ?? crypto.randomUUID(),
    objective,
    local_date,
    value,
    note: note.trim() || null,
    created_at: same?.created_at ?? at,
    updated_at: at,
  };
  const { id } = row;
  await writeLocal('objective_reading', 'upsert', row, {
    id,
    objective,
    local_date,
    value,
    note: row.note,
    updated_at: at,
  });
  return row;
}

/** The measures of Today with a value on top, unless they already have one of a later day. */
export function withReading(
  measures: readonly TodayMeasure[],
  { objective, local_date, value }: Pick<ObjectiveReading, 'local_date' | 'objective' | 'value'>,
): TodayMeasure[] {
  return measures.map((row) =>
    row.objective === objective && (row.last_date === null || local_date >= row.last_date)
      ? { ...row, value, last_date: local_date }
      : row,
  );
}

/** The values still in the outbox, which the API does not count yet. */
export async function pendingReadings(): Promise<ObjectiveReading[]> {
  const entries = await db.outbox.where('entity').equals('objective_reading').toArray();
  return entries.map((entry) => entry.data as unknown as ObjectiveReading);
}
