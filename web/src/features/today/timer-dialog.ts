import { create } from 'zustand';

type TimedHabit = { id: string; title: string };

/** What the dialog over Today times: one habit, or the ones a session can count for. */
export type TimerTarget =
  { kind: 'stopwatch'; habit: TimedHabit } | { kind: 'session'; habits: readonly TimedHabit[] };

interface TimerDialogStore {
  target: TimerTarget | null;
  /** What had the focus when it opened, to give it back. */
  opener: HTMLElement | null;
  /** `opener` is for a control that closes with its own dialog; the focused one by default. */
  show: (target: TimerTarget, opener?: HTMLElement | null) => void;
  close: () => void;
}

/**
 * The stopwatch or focus session to open over the page (flows 09 and 16), for the cards, the
 * detail and the blocks to ask for. The shell draws the stopwatch and the page draws the session.
 */
export const useTimerDialog = create<TimerDialogStore>((set) => ({
  target: null,
  opener: null,
  show: (target, opener) =>
    set({
      target,
      opener:
        opener ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null),
    }),
  close: () => set({ target: null }),
}));
