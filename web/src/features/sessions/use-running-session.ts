import { useSessionStore } from '@/features/sessions/session-store';
import { computeTimer, type TimerState } from '@/features/sessions/timer';
import { useNow } from '@/features/sessions/use-now';

/** Current state of the running session, recomputed every second from timestamps. */
export function useRunningSession(): { state: TimerState | null; habitTitle: string } {
  const active = useSessionStore((store) => store.active);
  const now = useNow(Boolean(active));
  return { state: active ? computeTimer(active, now) : null, habitTitle: active?.habitTitle ?? '' };
}
