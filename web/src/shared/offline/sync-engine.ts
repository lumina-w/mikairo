import type { QueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { newIdempotencyKey } from '@/shared/api/idempotency';
import { isApiError } from '@/shared/api/problem';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import { db, type OutboxEntry } from '@/shared/offline/db';
import { onOutboxChange, tableOf, TICKED } from '@/shared/offline/outbox';
import { useSyncStore } from '@/shared/offline/sync-store';

type SyncResult = components['schemas']['SyncResult'];
type SyncChange = components['schemas']['SyncChange'];
type PullEntity = components['schemas']['PullEntity'];

export const SYNC_MAX_OPERATIONS = 500;
const WRITE_DEBOUNCE_MS = 2000;
const INTERVAL_MS = 5 * 60 * 1000;
const BACKOFF_START_MS = 5000;
const BACKOFF_MAX_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 6;
/** Rejection codes after which the local row is removed instead of kept as pending. */
const DROPPED_ON_REJECT = new Set(['not_found', 'habit_archived']);
/** Rejections that keep the change queued until the cause is fixed (flow 05). */
const KEPT_ON_REJECT = 'sensitive_consent_required';

type LocalTable =
  | 'subcategories'
  | 'labels'
  | 'habit_horizons'
  | 'habits'
  | 'goals'
  | 'goal_metrics'
  | 'metric_readings'
  | 'visions'
  | 'objectives'
  | 'checkpoints'
  | 'task_stages'
  | 'tasks'
  | 'routines'
  | 'routine_marks'
  | 'savings_plans'
  | 'savings_movements'
  | 'objective_reviews'
  | 'reminders'
  | 'habit_logs'
  | 'focus_sessions'
  | 'stopwatch_runs'
  | 'focus_presets'
  | 'backlog_stages'
  | 'backlog_items'
  | 'session_plan_items'
  | 'period_results'
  | 'milestones'
  | 'notifications';

const pullTables: Record<PullEntity, LocalTable> = {
  subcategory: 'subcategories',
  label: 'labels',
  habit_horizon: 'habit_horizons',
  habit: 'habits',
  goal: 'goals',
  goal_metric: 'goal_metrics',
  metric_reading: 'metric_readings',
  vision: 'visions',
  objective: 'objectives',
  checkpoint: 'checkpoints',
  task_stage: 'task_stages',
  task: 'tasks',
  routine: 'routines',
  routine_mark: 'routine_marks',
  savings_plan: 'savings_plans',
  savings_movement: 'savings_movements',
  objective_review: 'objective_reviews',
  reminder: 'reminders',
  habit_log: 'habit_logs',
  focus_session: 'focus_sessions',
  stopwatch_run: 'stopwatch_runs',
  focus_preset: 'focus_presets',
  backlog_stage: 'backlog_stages',
  backlog_item: 'backlog_items',
  session_plan_item: 'session_plan_items',
  period_result: 'period_results',
  milestone: 'milestones',
  notification: 'notifications',
};

async function getState<T>(key: string): Promise<T | undefined> {
  return (await db.sync_state.get(key))?.value as T | undefined;
}
async function setState(key: string, value: unknown): Promise<void> {
  await db.sync_state.put({ key, value });
}

/** Opaque per-installation id for diagnostics only (no personal data). */
export async function deviceId(): Promise<string> {
  const existing = await getState<string>('device_id');
  if (existing) return existing;
  const id = crypto.randomUUID();
  await setState('device_id', id);
  return id;
}

async function refreshCounts(): Promise<void> {
  const [pending, rejected] = await Promise.all([db.outbox.count(), db.sync_rejections.count()]);
  useSyncStore.getState().set({ pendingCount: pending, rejectedCount: rejected });
}

/** Fired on `window` for each change the server refused for good, once it is in the report. */
export const CHANGE_REJECTED = 'kairo:change-rejected';

export interface RejectedChange {
  entity: OutboxEntry['entity'];
  code: string | null;
}

/** Fired on `window` when a record of this device achieved a measured objective (flow 27). */
export const OBJECTIVE_ACHIEVED = 'kairo:objective-achieved';

export interface AchievedObjective {
  title: string;
}

/** The entities whose refused row was never true for the server, so the device drops it. */
const LEAVES_ON_REJECT: ReadonlySet<string> = new Set([
  'metric_reading',
  'savings_movement',
  'objective_reading',
]);

/**
 * Applies one push result (offline-sync protocol, client side). Answers false when the entry
 * stays queued: while the sensitive data consent is withdrawn the server refuses new data with
 * `sensitive_consent_required`, and the change waits until the consent is given again (flow 05).
 */
async function applyResult(
  entry: OutboxEntry,
  result: SyncResult,
): Promise<'done' | 'kept' | 'edited'> {
  if (result.status === 'rejected' && result.code === KEPT_ON_REJECT) return 'kept';
  const table = db[tableOf[entry.entity]];
  const state = { edited: false };
  await db.transaction('rw', [table, db.habit_logs, db.outbox, db.sync_rejections], async () => {
    // A local edit made while this push was in flight collapsed into the same entry: the server
    // has the row now, so the entry stays as an update and keeps the newer local row.
    const current = await db.outbox.get(entry.seq ?? -1);
    if (current && current.updated_at !== entry.updated_at && result.status !== 'rejected') {
      await db.outbox.update(entry.seq ?? -1, { created: false });
      state.edited = true;
      return;
    }
    // The server kept its own row for the same day (one reading per metric and day, flow 20): the
    // device swaps its id for the server's.
    if (result.server_version && result.server_version.id !== entry.id)
      await table.delete(entry.id);
    if (result.status === 'applied' || result.status === 'duplicate') {
      if (result.server_version) await table.put(result.server_version as never);
    } else if (result.status === 'conflict') {
      // Last write wins on the server: keep its version and record the local one for the sync report.
      if (result.server_version) await table.put(result.server_version as never);
      // An item ticked later on another device needs no review: the latest tick is what counts.
      if (!TICKED.has(entry.entity))
        await db.sync_rejections.add({
          entity: entry.entity,
          id: entry.id,
          status: 'conflict',
          code: result.code,
          local: entry.data,
          server: result.server_version ?? null,
          created_at: new Date().toISOString(),
        });
    } else {
      // Rows the server will never take leave the device: a missing parent, or an archived
      // habit (`habit_archived`, R8). The report keeps the local copy.
      if (DROPPED_ON_REJECT.has(result.code ?? '')) await table.delete(entry.id);
      // A log written on this device for a day that already has one (a yes or no habit answered on
      // two devices) never existed for the server; the one it kept arrives with the pull (flow 08).
      if (
        entry.entity === 'habit_log' &&
        entry.op === 'upsert' &&
        entry.created &&
        result.code === 'day_already_logged'
      )
        await table.delete(entry.id);
      // A refused run (another one open, a closed run, a habit that cannot take it) never
      // existed for the server: the device drops it and the log its stop wrote; the open run of
      // another device arrives with the next pull.
      if (entry.entity === 'stopwatch_run') {
        await table.delete(entry.id);
        const logId = (entry.data as { log_id?: string | null }).log_id;
        if (logId) await db.habit_logs.delete(logId);
      }
      // A refused reading (a closed goal, the starting value, a process metric), savings movement
      // (less than zero left, a closed objective) or value of an objective leaves the device and
      // goes to the report (flows 20, 24 and 27).
      if (LEAVES_ON_REJECT.has(entry.entity) && entry.op === 'upsert') await table.delete(entry.id);
      // A refused tick (its list or its week closed before) goes back to what it was.
      if (TICKED.has(entry.entity) && !DROPPED_ON_REJECT.has(result.code ?? '')) {
        if (entry.before) await table.put(entry.before as never);
        else await table.delete(entry.id);
      }
      await db.sync_rejections.add({
        entity: entry.entity,
        id: entry.id,
        status: 'rejected',
        code: result.code,
        local: entry.data,
        server: null,
        created_at: new Date().toISOString(),
      });
    }
    await db.outbox.delete(entry.seq ?? -1);
  });
  if (result.status === 'rejected')
    window.dispatchEvent(
      new CustomEvent<RejectedChange>(CHANGE_REJECTED, {
        detail: { entity: entry.entity, code: result.code ?? null },
      }),
    );
  return state.edited ? 'edited' : 'done';
}

/** Sends the outbox; answers whether it had something to send. */
async function push(): Promise<boolean> {
  const device = await deviceId();
  for (let sent = false; ; sent = true) {
    const batch = await db.outbox.orderBy('seq').limit(SYNC_MAX_OPERATIONS).toArray();
    if (batch.length === 0) return sent;
    const response = await unwrap(
      api.POST('/sync/push', {
        params: { header: { 'Idempotency-Key': newIdempotencyKey() } },
        body: {
          device_id: device,
          operations: batch.map((entry) => ({
            entity: entry.entity,
            op: entry.op,
            data: entry.data as never,
          })),
        },
      }),
    );
    let kept = false;
    let edited = false;
    for (const result of response.results) {
      const entry = batch[result.index];
      if (!entry) continue;
      const outcome = await applyResult(entry, result);
      if (outcome === 'kept') kept = true;
      if (outcome === 'edited') edited = true;
    }
    // Kept entries would come back in the next batch: stop until the next sync.
    // An entry edited during the push goes out in the next round of this same run.
    if (kept || (batch.length < SYNC_MAX_OPERATIONS && !edited)) return true;
  }
}

/** The API is deployed before the web app, so it can send entities this build has no table for. */
function isKnown(entity: string): entity is PullEntity {
  return Object.hasOwn(pullTables, entity);
}

async function applyChange(change: SyncChange): Promise<void> {
  const table = db[pullTables[change.entity]];
  // A row with a pending local change waits for its own push.
  if (
    change.entity === 'habit_log' ||
    change.entity === 'focus_session' ||
    change.entity === 'stopwatch_run' ||
    change.entity === 'session_plan_item' ||
    change.entity === 'metric_reading' ||
    change.entity === 'savings_movement' ||
    TICKED.has(change.entity)
  ) {
    const pending = await db.outbox.where('[entity+id]').equals([change.entity, change.id]).count();
    if (pending > 0) return;
  }
  if (change.op === 'delete') await table.delete(change.id);
  else await table.put({ ...(change.data as object), change_seq: change.change_seq } as never);
}

/** The objective a change takes to achieved, when it has a measure and was open here. */
async function achievedBy({ entity, id, op, data }: SyncChange): Promise<AchievedObjective[]> {
  if (entity !== 'objective' || op === 'delete') return [];
  const before = await db.objectives.get(id);
  const after = data as unknown as { status: string; title: string; unit: string | null };
  const open = before?.status === 'planned' || before?.status === 'active';
  return open && after.unit !== null && after.status === 'achieved' ? [{ title: after.title }] : [];
}

/** Brings the changes; `recorded` is whether this device has just sent some. */
async function pull(recorded: boolean): Promise<void> {
  let cursor = await getState<string>('cursor');
  // The cursor is already past the rows an older build skipped: once this build
  // has their table, only a full pull brings them.
  let skipped = (await getState<string[]>('skipped_entities')) ?? [];
  if (skipped.some(isKnown)) {
    cursor = undefined;
    skipped = [];
    await db.sync_state.bulkDelete(['cursor', 'skipped_entities']);
  }
  for (;;) {
    try {
      const page = await unwrap(
        api.GET('/sync/pull', {
          params: { query: cursor ? { cursor, limit: 500 } : { limit: 500 } },
        }),
      );
      const achieved: AchievedObjective[] = [];
      await db.transaction('rw', db.tables, async () => {
        for (const change of page.changes) {
          if (recorded) achieved.push(...(await achievedBy(change)));
          if (isKnown(change.entity)) await applyChange(change);
          else if (!skipped.includes(change.entity)) skipped = [...skipped, change.entity];
        }
        if (skipped.length > 0) await setState('skipped_entities', skipped);
        await setState('cursor', page.next_cursor);
      });
      for (const detail of achieved)
        window.dispatchEvent(new CustomEvent<AchievedObjective>(OBJECTIVE_ACHIEVED, { detail }));
      // A server that repeats the cursor while reporting more pages would loop forever: stop.
      if (!page.has_more || page.next_cursor === cursor) return;
      cursor = page.next_cursor;
    } catch (error) {
      if (isApiError(error) && error.code === 'sync_cursor_expired' && cursor) {
        cursor = undefined;
        await db.sync_state.delete('cursor');
        continue;
      }
      throw error;
    }
  }
}

let running: Promise<void> | null = null;
let queryClient: QueryClient | null = null;
let backoffMs = BACKOFF_START_MS;
let attempts = 0;
let retryTimer: number | undefined;

/**
 * One sync run: push the outbox in insertion order, then pull from the stored
 * cursor until `has_more` is false. A network failure stops the run and keeps
 * the outbox; 5xx and 429 back off (5 s doubling to 10 min, 6 attempts).
 */
export function runSync(): Promise<void> {
  running ??= (async () => {
    const store = useSyncStore.getState();
    try {
      if (!navigator.onLine) {
        store.set({ state: (await db.outbox.count()) > 0 ? 'pending' : 'synced' });
        return;
      }
      store.set({ state: 'syncing' });
      await pull(await push());
      attempts = 0;
      backoffMs = BACKOFF_START_MS;
      const now = new Date().toISOString();
      await setState('last_synced_at', now);
      store.set({ state: 'synced', lastSyncedAt: now });
      if (queryClient) {
        // Refetches are not awaited: a paused query (offline) must never block the next sync run.
        for (const key of [
          queryKeys.views.all,
          queryKeys.habits.all,
          queryKeys.wallet.all,
          queryKeys.milestones.all,
          queryKeys.notifications.all,
          // A pushed reading moves its goal's progress (flow 20, decision 4).
          queryKeys.goals.all,
          // A pushed tick moves its list, the counts of its checkpoint and an achievement (flow 22).
          queryKeys.tasks.all,
          queryKeys.routines.all,
          queryKeys.savings.all,
          queryKeys.vision.all,
          // A pushed log moves the open period, and a late one rebuilds closed reports (flow 17).
          queryKeys.reports.all,
        ]) {
          void queryClient.invalidateQueries({ queryKey: key });
        }
      }
      window.dispatchEvent(new Event('kairo:data-synced'));
    } catch (error) {
      const retryable = isApiError(error) && (error.status === 429 || error.status >= 500);
      if (isApiError(error) && error.status === 401) store.set({ state: 'pending' });
      else if (isApiError(error) && error.isNetwork) store.set({ state: 'pending' });
      else store.set({ state: 'error' });
      if (retryable && attempts < MAX_ATTEMPTS) {
        attempts += 1;
        window.clearTimeout(retryTimer);
        retryTimer = window.setTimeout(() => void runSync(), backoffMs);
        backoffMs = Math.min(backoffMs * 2, BACKOFF_MAX_MS);
      }
    } finally {
      await refreshCounts();
      running = null;
    }
  })();
  return running;
}

/**
 * Starts the triggers of the protocol: app open, the `online` event, 2 s
 * after a local write, every 5 minutes, and when the app becomes visible.
 * Returns a stop function (used on logout).
 */
export function startSyncEngine(client: QueryClient): () => void {
  queryClient = client;
  let debounce: number | undefined;
  const schedule = () => {
    void refreshCounts();
    window.clearTimeout(debounce);
    debounce = window.setTimeout(() => void runSync(), WRITE_DEBOUNCE_MS);
  };
  const onVisible = () => {
    if (document.visibilityState === 'visible') void runSync();
  };
  const onOnline = () => void runSync();
  const unsubscribe = onOutboxChange(schedule);
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOnline);
  document.addEventListener('visibilitychange', onVisible);
  const interval = window.setInterval(() => void runSync(), INTERVAL_MS);
  void getState<string>('last_synced_at').then((value) =>
    useSyncStore.getState().set({ lastSyncedAt: value ?? null }),
  );
  void runSync();
  return () => {
    unsubscribe();
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOnline);
    document.removeEventListener('visibilitychange', onVisible);
    window.clearInterval(interval);
    window.clearTimeout(debounce);
    window.clearTimeout(retryTimer);
    queryClient = null;
  };
}

/** Owner of the local data; a different account wipes it after confirmation (offline doc: account switch). */
export async function localOwner(): Promise<string | undefined> {
  return getState<string>('owner_user_id');
}
export async function setLocalOwner(userId: string): Promise<void> {
  await setState('owner_user_id', userId);
}
