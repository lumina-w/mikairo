import { lazy, Suspense, useEffect, useRef } from 'react';
import { useTimerDialog } from '@/features/today/timer-dialog';
import { i18n } from '@/shared/i18n/i18n';

const SessionDialog = lazy(async () => {
  const [module] = await Promise.all([
    import('@/features/sessions/session-dialog'),
    i18n.loadNamespaces(['sessions', 'habitDetail', 'stopwatch']),
  ]);
  return { default: module.SessionDialog };
});

/**
 * The focus session over the page, without leaving it (flow 08). The shell draws the stopwatch,
 * which outlives the page once it runs; leaving the page closes one that has not started.
 */
export function TodayTimer() {
  const target = useTimerDialog((store) => store.target);
  const close = useTimerDialog((store) => store.close);
  const session = target?.kind === 'session' ? target : null;
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const { target: left } = useTimerDialog.getState();
      // StrictMode mounts it twice, which is not leaving.
      queueMicrotask(() => {
        if (!mounted.current && useTimerDialog.getState().target === left) close();
      });
    };
  }, [close]);
  // Its dialog steps aside for a sheet and forgets where the focus was.
  useEffect(() => {
    if (!session) useTimerDialog.getState().opener?.focus();
  }, [session]);
  if (!session) return null;
  return (
    <Suspense fallback={null}>
      <SessionDialog habits={session.habits} onClose={close} />
    </Suspense>
  );
}
