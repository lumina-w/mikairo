import { useLiveQuery } from 'dexie-react-hooks';
import { closeLocalNotification } from '@/features/notifications/local-notifications';
import { isOpen, pausedSecondsAt, type StopwatchRun } from '@/features/stopwatch/stopwatch-time';
import type { components } from '@/shared/api/schema.gen';
import { db } from '@/shared/offline/db';
import { writeLocal } from '@/shared/offline/outbox';

type StopwatchRunSync = components['schemas']['StopwatchRunSync'];

/** The tag of the local notification of a running stopwatch, so a stop or discard removes it. */
export const STOPWATCH_NOTIFICATION = 'kairo-stopwatch';

/** Device state: the id of the run started on this device, the only one that locks it. */
const STARTED_HERE_KEY = 'stopwatch:started_here';

export const markStartedHere = (id: string) =>
  db.ui_state.put({ key: STARTED_HERE_KEY, value: id });

const clearStartedHere = () => db.ui_state.delete(STARTED_HERE_KEY);

async function readRunHere(): Promise<StopwatchRun | null> {
  const id = (await db.ui_state.get(STARTED_HERE_KEY))?.value;
  const run = typeof id === 'string' ? await db.stopwatch_runs.get(id) : undefined;
  return run && isOpen(run) ? run : null;
}

/** The open run started on this device; null without one, undefined while it loads. */
export function useRunHere(): StopwatchRun | null | undefined {
  return useLiveQuery(readRunHere, [], undefined);
}

/** The open run of this person, from this device or pulled from another; undefined while it loads. */
export function useOpenRun(): StopwatchRun | null | undefined {
  return useLiveQuery(
    async () => (await readRunHere()) ?? (await db.stopwatch_runs.filter(isOpen).first()) ?? null,
    [],
    undefined,
  );
}

function syncState(run: StopwatchRun, extra: Partial<StopwatchRunSync> = {}): StopwatchRunSync {
  return {
    id: run.id,
    habit: run.habit,
    local_date: run.local_date,
    started_at: run.started_at,
    paused_at: run.paused_at,
    paused_seconds: run.paused_seconds,
    status: run.status,
    stopped_at: run.stopped_at,
    confirmed_minutes: run.confirmed_minutes,
    updated_at: run.updated_at,
    ...extra,
  };
}

export function saveRun(run: StopwatchRun, extra?: Partial<StopwatchRunSync>) {
  return writeLocal('stopwatch_run', 'upsert', run, syncState(run, extra));
}

/** What every end of a run leaves behind on this device. */
export async function forgetRun() {
  await clearStartedHere();
  void closeLocalNotification(STOPWATCH_NOTIFICATION);
}

/** Closes the run without its time (flow 09, decision 5); one that is closed already stays so. */
export async function discardRun(id: string) {
  const run = await db.stopwatch_runs.get(id);
  if (run && isOpen(run)) {
    const now = Date.now();
    await saveRun({
      ...run,
      status: 'discarded',
      paused_seconds: pausedSecondsAt(run, now),
      paused_at: null,
      updated_at: new Date(now).toISOString(),
    });
  }
  await forgetRun();
}
