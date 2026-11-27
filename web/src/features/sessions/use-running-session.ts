import { useSessionStore } from './session-store';
import { computeTimer, type TimerState } from './timer';
import { useNow } from './use-now';

/** Current state of the running session, recomputed every second from timestamps. */
export function useRunningSession(): { state: TimerState | null; habitTitle: string } {
  const active = useSessionStore((store) => store.active);
  const now = useNow(Boolean(active));
  return { state: active ? computeTimer(active, now) : null, habitTitle: active?.habitTitle ?? '' };
}
