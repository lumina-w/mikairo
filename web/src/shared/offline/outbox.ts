import type { components } from '@/shared/api/schema.gen';
import { db, type OutboxEntry } from '@/shared/offline/db';

type HabitLog = components['schemas']['HabitLog'];
type FocusSession = components['schemas']['FocusSession'];
type StopwatchRun = components['schemas']['StopwatchRun'];
type StopwatchRunSync = components['schemas']['StopwatchRunSync'];
type SessionPlanItem = components['schemas']['SessionPlanItem'];
type MetricReading = components['schemas']['MetricReading'];
type MetricReadingSync = components['schemas']['MetricReadingSync'];
type Task = components['schemas']['Task'];
type TaskTickSync = components['schemas']['TaskTickSync'];
type RoutineMark = components['schemas']['RoutineMark'];
type RoutineMarkSync = components['schemas']['RoutineMarkSync'];
type SavingsMovement = components['schemas']['SavingsMovement'];
type SavingsMovementSync = components['schemas']['SavingsMovementSync'];
type ObjectiveReading = components['schemas']['ObjectiveReading'];
type ObjectiveReadingPush = components['schemas']['ObjectiveReadingPush'];

/** Change counter listeners (the sync engine schedules a push 2 s after a write). */
const listeners = new Set<() => void>();
export function onOutboxChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function notify() {
  for (const listener of listeners) listener();
}

export const tableOf = {
  habit_log: 'habit_logs',
  focus_session: 'focus_sessions',
  stopwatch_run: 'stopwatch_runs',
  session_plan_item: 'session_plan_items',
  metric_reading: 'metric_readings',
  task: 'tasks',
  routine_mark: 'routine_marks',
  savings_movement: 'savings_movements',
  objective_reading: 'objective_readings',
} as const;

/** The entities a device only ticks: a refused tick is undone and the latest one needs no report. */
export const TICKED: ReadonlySet<string> = new Set(['task', 'routine_mark']);
type WritableEntity = keyof typeof tableOf;

/**
 * Writes a row and its outbox entry in one Dexie transaction (offline
 * protocol: the UI renders it at once and it syncs later). Repeated edits of
 * a pending row collapse into one entry with the latest payload; a delete of
 * a row that never reached the server just drops both. A stopwatch run is
 * stored as the API serves it and pushed as its sync state (`StopwatchRunSync`),
 * which carries the log the stop creates. An outcome metric reading is stored as the API serves
 * it and pushed as `MetricReadingSync` (flow 20, decision 4). A task is only ticked: it is pushed as
 * `TaskTickSync` and keeps the row it had, to undo a refused tick (flow 22).
 */
export async function writeLocal(entity: 'habit_log', op: 'upsert', row: HabitLog): Promise<void>;
export async function writeLocal(
  entity: 'focus_session',
  op: 'upsert',
  row: FocusSession,
): Promise<void>;
export async function writeLocal(
  entity: 'session_plan_item',
  op: 'upsert',
  row: SessionPlanItem,
): Promise<void>;
export async function writeLocal(
  entity: 'stopwatch_run',
  op: 'upsert',
  row: StopwatchRun,
  data: StopwatchRunSync,
): Promise<void>;
export async function writeLocal(
  entity: 'metric_reading',
  op: 'upsert',
  row: MetricReading,
  data: MetricReadingSync,
): Promise<void>;
export async function writeLocal(
  entity: 'task',
  op: 'upsert',
  row: Task,
  data: TaskTickSync,
): Promise<void>;
export async function writeLocal(
  entity: 'routine_mark',
  op: 'upsert',
  row: RoutineMark,
  data: RoutineMarkSync,
): Promise<void>;
export async function writeLocal(
  entity: 'savings_movement',
  op: 'upsert',
  row: SavingsMovement,
  data: SavingsMovementSync,
): Promise<void>;
export async function writeLocal(
  entity: 'objective_reading',
  op: 'upsert',
  row: ObjectiveReading,
  data: ObjectiveReadingPush,
): Promise<void>;
export async function writeLocal(
  entity: WritableEntity,
  op: 'delete',
  row: { id: string; updated_at: string },
): Promise<void>;
export async function writeLocal(
  entity: WritableEntity,
  op: 'upsert' | 'delete',
  row: { id: string; updated_at: string },
  data: Record<string, unknown> = row,
): Promise<void> {
  const table = db[tableOf[entity]];
  await db.transaction('rw', [table, db.outbox], async () => {
    const pending = await db.outbox.where('[entity+id]').equals([entity, row.id]).first();
    const previous = await table.get(row.id);
    const existed = Boolean(previous);
    if (op === 'delete') {
      if (pending?.created) {
        // The server never saw this row: dropping it locally is enough.
        await db.outbox.delete(pending.seq ?? -1);
        await table.delete(row.id);
        return;
      }
      if (existed) await table.update(row.id, { is_deleted: true, updated_at: row.updated_at });
    } else {
      await table.put(row as never);
    }
    const entry: OutboxEntry = {
      ...(pending?.seq !== undefined ? { seq: pending.seq } : {}),
      entity,
      op,
      id: row.id,
      data: op === 'delete' ? { id: row.id, updated_at: row.updated_at } : data,
      updated_at: row.updated_at,
      attempts: 0,
      status: 'pending',
      created_at: pending?.created_at ?? new Date().toISOString(),
      ...(TICKED.has(entity)
        ? {
            before: pending ? (pending.before ?? null) : (previous ?? null),
          }
        : {}),
      created: pending ? pending.created : op === 'upsert' && !existed,
    };
    await db.outbox.put(entry);
  });
  notify();
}

export function pendingCount(): Promise<number> {
  return db.outbox.count();
}

/** Habit ids with at least one log waiting to sync (the "Sin sincronizar" pill). */
export async function pendingHabitIds(): Promise<Set<string>> {
  const entries = (await db.outbox.where('entity').anyOf('habit_log', 'stopwatch_run').toArray())
    // A stopwatch run carries a log once it is stopped (`log_id`).
    .filter((entry) => entry.entity === 'habit_log' || Boolean(entry.data.log_id));
  return new Set(
    entries
      .map((entry) => entry.data.habit)
      .filter((habit): habit is string => typeof habit === 'string'),
  );
}
