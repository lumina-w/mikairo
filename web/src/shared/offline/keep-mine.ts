import { db, type SyncRejection } from '@/shared/offline/db';
import { TICKED, writeLocal } from '@/shared/offline/outbox';

/** The entities whose row in Dexie is what the push sends. */
const PUSHED_AS_STORED: ReadonlySet<string> = new Set([
  'habit_log',
  'focus_session',
  'session_plan_item',
]);

/** What the push of a stopped run carries for its log, which is not part of the run. */
const STOP_ONLY: ReadonlySet<string> = new Set(['log_id', 'value', 'moment', 'note']);

/** A deleted row is pushed with its id and its instant only. */
const isDelete = ({ local }: SyncRejection) =>
  Object.keys(local).every((key) => key === 'id' || key === 'updated_at');

/**
 * Whether the version of this device can win when it is sent again. Only a conflict was about the
 * date; a tick never asks, and the server keeps a closed stopwatch run as it is.
 */
export function canKeepMine({ entity, server, status }: SyncRejection): boolean {
  if (status !== 'conflict' || !server || TICKED.has(entity)) return false;
  return entity !== 'stopwatch_run' || server.status === 'running' || server.status === 'paused';
}

/** Queues the local version of a conflict again, as its own entity and newer than the server's. */
export async function keepMine(rejection: SyncRejection, now: Date = new Date()): Promise<void> {
  const { entity, local, server } = rejection;
  if (!canKeepMine(rejection) || !server) return;
  // A day keeps one reading: the server may have answered with its own, under another id.
  const mine = { ...local, id: String(server.id), updated_at: now.toISOString() };
  if (isDelete(rejection)) await writeLocal(entity as 'habit_log', 'delete', mine);
  else if (PUSHED_AS_STORED.has(entity))
    await writeLocal(entity as 'habit_log', 'upsert', mine as never);
  else if (entity === 'stopwatch_run') {
    const run = Object.entries(mine).filter(([key]) => !STOP_ONLY.has(key));
    const log = local.log_id ?? null;
    await writeLocal(
      entity,
      'upsert',
      { ...server, ...Object.fromEntries(run), log } as never,
      mine as never,
    );
  } else
    await writeLocal(
      entity as 'metric_reading',
      'upsert',
      { ...server, ...mine } as never,
      mine as never,
    );
  await db.sync_rejections.delete(rejection.seq ?? -1);
}
