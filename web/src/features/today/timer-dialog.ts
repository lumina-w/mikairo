import { create } from 'zustand';

type TimedHabit = { id: string; title: string };

/** What the dialog over Today times: one habit, or the ones a session can count for. */
export type TimerTarget =
  { kind: 'stopwatch'; habit: TimedHabit } | { kind: 'session'; habits: readonly TimedHabit[] };

interface TimerDialogStore {
  target: TimerTarget | null;
  /** What had the focus when it opened, to give it back. */
  opener: HTMLElement | null;
  show: (target: TimerTarget) => void;
  close: () => void;
}

/**
 * The stopwatch or focus session open over Today (flows 09 and 16), for the cards, the detail and
 * the blocks to open and the page to draw. The time itself lives in Dexie and in the session
 * store, so closing the dialog stops nothing.
 */
export const useTimerDialog = create<TimerDialogStore>((set) => ({
  target: null,
  opener: null,
  show: (target) =>
    set({
      target,
      opener: document.activeElement instanceof HTMLElement ? document.activeElement : null,
    }),
  close: () => set({ target: null }),
}));
