import { lazy, Suspense, useEffect, useRef } from 'react';
import { useLockTimer } from '@/app/layout/timer-lock-store';
import { discardRun, useRunHere } from '@/features/stopwatch/open-run';
import { useTimerDialog } from '@/features/today/timer-dialog';
import { i18n } from '@/shared/i18n/i18n';

const StopwatchDialog = lazy(async () => {
  const [module] = await Promise.all([
    import('@/features/stopwatch/stopwatch-dialog'),
    i18n.loadNamespaces([
      'stopwatch',
      'today',
      'onboarding',
      'habitDetail',
      'habitForm',
      'routines',
    ]),
  ]);
  return { default: module.StopwatchDialog };
});

/**
 * The window of the stopwatch (flow 09), for every screen: a habit asks for it before it starts,
 * and a run started on this device keeps it open and the app locked, also after a reload. It is
 * one window through both, so starting changes nothing around it. Its code and strings load only
 * with it.
 */
export function ShellStopwatch() {
  const here = useRunHere();
  const target = useTimerDialog((store) => store.target);
  const close = useTimerDialog((store) => store.close);
  useLockTimer({
    open: here === undefined ? undefined : here !== null,
    startedAt: here?.started_at,
    leave: async () => {
      if (here) await discardRun(here.id);
      close();
    },
  });

  const habit = target?.kind === 'stopwatch' ? target.habit : undefined;
  const shown = Boolean(here ?? habit);
  const wasShown = useRef(false);
  // The window steps aside for a sheet and forgets where the focus was. After a reload nothing
  // opened it, so the focus goes to the page.
  useEffect(() => {
    if (wasShown.current && !shown) {
      const { opener } = useTimerDialog.getState();
      (opener?.isConnected ? opener : document.getElementById('main'))?.focus();
    }
    wasShown.current = shown;
  }, [shown]);

  if (!shown) return null;
  return (
    <Suspense fallback={null}>
      <StopwatchDialog habit={habit} locked={Boolean(here)} onClose={close} />
    </Suspense>
  );
}
