import { lazy, Suspense, useEffect } from 'react';
import { useTimerDialog } from '@/features/today/timer-dialog';
import { i18n } from '@/shared/i18n/i18n';

const StopwatchDialog = lazy(async () => {
  const [module] = await Promise.all([
    import('@/features/stopwatch/stopwatch-dialog'),
    i18n.loadNamespaces(['stopwatch', 'today', 'onboarding']),
  ]);
  return { default: module.StopwatchDialog };
});

const SessionDialog = lazy(async () => {
  const [module] = await Promise.all([
    import('@/features/sessions/session-dialog'),
    i18n.loadNamespaces(['sessions', 'habitDetail', 'stopwatch']),
  ]);
  return { default: module.SessionDialog };
});

/** The stopwatch or the focus session over Today, without leaving the page (flow 08). */
export function TodayTimer() {
  const target = useTimerDialog((store) => store.target);
  const close = useTimerDialog((store) => store.close);
  // Leaving Today closes it; the time goes on.
  useEffect(() => close, [close]);
  // Its dialog steps aside for a sheet and forgets where the focus was.
  useEffect(() => {
    if (!target) useTimerDialog.getState().opener?.focus();
  }, [target]);
  if (!target) return null;
  return (
    <Suspense fallback={null}>
      {target.kind === 'stopwatch' ? (
        <StopwatchDialog habit={target.habit} onClose={close} />
      ) : (
        <SessionDialog habits={target.habits} onClose={close} />
      )}
    </Suspense>
  );
}
