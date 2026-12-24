import { useLiveQuery } from 'dexie-react-hooks';
import { useLocation } from 'react-router';
import { db } from '@/shared/offline/db';

/** Whether the shell shows the stopwatch mini timer: a run is open and its own screen is not. */
export function useStopwatchShown(): boolean {
  const location = useLocation();
  const open = useLiveQuery(
    async () =>
      (await db.stopwatch_runs
        .filter((run) => run.status === 'running' || run.status === 'paused')
        .count()) > 0,
    [],
    false,
  );
  return open && location.pathname !== '/stopwatch';
}
