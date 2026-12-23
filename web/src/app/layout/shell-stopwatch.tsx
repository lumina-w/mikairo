import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense } from 'react';
import { db } from '@/shared/offline/db';

const StopwatchMiniTimer = lazy(() =>
  import('@/app/layout/stopwatch-mini-timer').then((m) => ({ default: m.StopwatchMiniTimer })),
);

/**
 * The open stopwatch run in the shell (flow 09). The timer and its strings load only while a run
 * is open, so the first load does not carry them.
 */
export function ShellStopwatch({ placement }: { placement: 'header' }) {
  const open = useLiveQuery(
    async () =>
      (await db.stopwatch_runs
        .filter((run) => run.status === 'running' || run.status === 'paused')
        .count()) > 0,
    [],
    false,
  );
  if (!open) return null;
  return (
    <Suspense fallback={null}>
      <StopwatchMiniTimer placement={placement} />
    </Suspense>
  );
}
