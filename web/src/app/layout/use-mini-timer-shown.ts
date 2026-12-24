import { useLocation } from 'react-router';
import { useRunningSession } from '@/features/sessions/use-running-session';

/** Whether the shell shows the mini timer: a session runs and its own screen is not open. */
export function useMiniTimerShown(): boolean {
  const { state } = useRunningSession();
  const location = useLocation();
  return Boolean(state && state.phase !== 'done' && location.pathname !== '/sessions/active');
}
