import { useEffect, useRef } from 'react';
import { useTimerDialog } from '@/features/today/timer-dialog';

/**
 * Leaving the page closes a stopwatch or a session that has not started (flow 08). The shell draws
 * both, which outlive the page once they run.
 */
export function TodayTimer() {
  const close = useTimerDialog((store) => store.close);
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
  return null;
}
