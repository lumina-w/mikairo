import type { components } from '@/shared/api/schema.gen';
import { db, type OutboxEntry } from '@/shared/offline/db';
import { writeLocal } from '@/shared/offline/outbox';

type MetricReading = components['schemas']['MetricReading'];
type MetricReadingSync = components['schemas']['MetricReadingSync'];

export interface ReadingValue {
  local_date: string;
  value: number;
  note: string | null;
}

/** Newest day first; on the same day the starting value goes last. */
function byDayDesc(a: MetricReading, b: MetricReading): number {
  if (a.local_date !== b.local_date) return a.local_date < b.local_date ? 1 : -1;
  return Number(a.is_start) - Number(b.is_start);
}

/**
 * The readings of a metric as this device knows them (flow 20, decision 4): the last ones read
 * (from the API, or pulled into Dexie when the API list was never loaded) with the changes still
 * in the outbox on top. One reading per metric and day, so a pending value replaces the one of its
 * day; a pending delete hides its row. Undefined while nothing is known.
 */
export function mergePendingReadings(
  base: readonly MetricReading[] | undefined,
  pending: readonly OutboxEntry[],
  metricId: string,
): MetricReading[] | undefined {
  const mine = pending.filter((entry) => entry.entity === 'metric_reading');
  const deleted = new Set(mine.filter((entry) => entry.op === 'delete').map((entry) => entry.id));
  const upserts = mine
    .filter((entry) => entry.op === 'upsert' && entry.data.metric === metricId)
    .map((entry) => entry.data as unknown as MetricReadingSync);
  if (!base && upserts.length === 0) return undefined;
  const starts: MetricReading[] = [];
  const byDay = new Map<string, MetricReading>();
  for (const reading of base ?? []) {
    if (deleted.has(reading.id)) continue;
    if (reading.is_start) starts.push(reading);
    else byDay.set(reading.local_date, reading);
  }
  for (const data of upserts) {
    const previous = byDay.get(data.local_date);
    byDay.set(data.local_date, {
      id: data.id,
      metric: data.metric,
      local_date: data.local_date,
      value: data.value,
      note: data.note ?? null,
      is_start: false,
      created_at: previous?.id === data.id ? previous.created_at : data.updated_at,
      updated_at: data.updated_at,
    });
  }
  return [...starts, ...byDay.values()].sort(byDayDesc);
}

/**
 * Records a value of an outcome metric on this device and queues it for `/sync/push`. A value for
 * a day that already has one edits that reading (same id), so the server sees one row per day; a
 * reading known only from the API is copied into Dexie first, so a later delete is still pushed.
 */
export async function recordReadingLocally(
  metricId: string,
  input: ReadingValue,
  known: readonly MetricReading[],
  now: Date = new Date(),
): Promise<MetricReading> {
  const stored = await db.metric_readings.where('metric').equals(metricId).toArray();
  const same = [...known, ...stored].find(
    (reading) => !reading.is_start && reading.local_date === input.local_date,
  );
  if (same && !stored.some((reading) => reading.id === same.id)) await db.metric_readings.put(same);
  const updatedAt = now.toISOString();
  const row: MetricReading = {
    id: same?.id ?? crypto.randomUUID(),
    metric: metricId,
    local_date: input.local_date,
    value: input.value,
    note: input.note,
    is_start: false,
    created_at: same?.created_at ?? updatedAt,
    updated_at: updatedAt,
  };
  const data: MetricReadingSync = {
    id: row.id,
    metric: metricId,
    local_date: row.local_date,
    value: row.value,
    note: row.note,
    updated_at: updatedAt,
  };
  await writeLocal('metric_reading', 'upsert', row, data);
  return row;
}

/** Deletes a reading on this device and queues the delete (the starting value is never deleted). */
export async function deleteReadingLocally(id: string, now: Date = new Date()): Promise<void> {
  await writeLocal('metric_reading', 'delete', { id, updated_at: now.toISOString() });
}
