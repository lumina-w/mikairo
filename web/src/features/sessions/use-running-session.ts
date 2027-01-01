import { countedNow, useSessionStore } from '@/features/sessions/session-store';
import { computeTimer, type TimerState } from '@/features/sessions/timer';
import { useNow } from '@/features/sessions/use-now';

/** The warning before the block ends, so the person can extend it in the calendar (step 5). */
export const BLOCK_WARNING_MS = 5 * 60_000;

/** Current state of the running session, recomputed every second from timestamps. */
export function useRunningSession(): {
  state: TimerState | null;
  habitTitle: string;
  /** Whether the session's calendar block has ended, so it stopped counting (decision 3). */
  blockEnded: boolean;
  /** Milliseconds until the block ends, or null without a known block. */
  blockLeftMs: number | null;
} {
  const active = useSessionStore((store) => store.active);
  const now = useNow(Boolean(active));
  const blockEnd = active?.blockEnd ?? null;
  return {
    state: active ? computeTimer(active, countedNow(active, now)) : null,
    habitTitle: active?.habitTitle ?? '',
    blockEnded: blockEnd !== null && now >= blockEnd,
    blockLeftMs: blockEnd === null ? null : Math.max(0, blockEnd - now),
  };
}
