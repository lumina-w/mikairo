import { lazy, Suspense } from 'react';
import { useStopwatchShown } from '@/app/layout/use-stopwatch-shown';

const StopwatchMiniTimer = lazy(() =>
  import('@/app/layout/stopwatch-mini-timer').then((m) => ({ default: m.StopwatchMiniTimer })),
);

/**
 * The open stopwatch run in the shell (flow 09). The timer and its strings load only while a run
 * is open, so the first load does not carry them.
 */
export function ShellStopwatch({ placement }: { placement: 'floating' | 'header' }) {
  if (!useStopwatchShown()) return null;
  return (
    <Suspense fallback={null}>
      <StopwatchMiniTimer placement={placement} />
    </Suspense>
  );
}
