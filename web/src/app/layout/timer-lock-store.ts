import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import { create } from 'zustand';

/** A timer that loses its time, and coins, when the person leaves it without saving. */
export interface LeavableTimer {
  /** The instant it started: leaving is free during its first minute. */
  startedAt: string;
  /** Closes it without its time. */
  leave: () => Promise<void>;
}

interface Question {
  timer: LeavableTimer;
  /** The timer locks the app, so the lock lasts until `onLeft` has run. */
  locks: boolean;
  /** Goes on with what the person was leaving for. */
  onLeft?: (() => void) | undefined;
  onStay?: (() => void) | undefined;
}

interface TimerLockStore {
  /** The open timers of this device; null for one that is still being read. */
  timers: Readonly<Record<string, LeavableTimer | null>>;
  /** What the person is being asked before they leave. */
  question: Question | null;
}

export const useTimerLockStore = create<TimerLockStore>(() => ({ timers: {}, question: null }));

const lockingTimer = ({ timers }: TimerLockStore) =>
  Object.values(timers).find((timer) => timer !== null);

const locked = (store: TimerLockStore) =>
  lockingTimer(store) !== undefined || Boolean(store.question?.locks);

const held = (store: TimerLockStore) => locked(store) || Object.keys(store.timers).length > 0;

/** Whether an open timer takes the whole app. */
export const isTimerLocked = () => locked(useTimerLockStore.getState());
export const useTimerLocked = () => useTimerLockStore(locked);

/** Whether the notices of the shell wait: a timer is open, or it is not known yet. */
export const areNoticesHeld = () => held(useTimerLockStore.getState());
export const useNoticesHeld = () => useTimerLockStore(held);

/**
 * Locks the app while a timer started on this device is open. Its window stays with the feature
 * that owns it, which calls `askToLeave` from its X and its Escape.
 */
export function useLockTimer({
  open,
  startedAt,
  leave,
}: {
  /** Undefined while it is being read: the notices wait and nothing else is locked. */
  open: boolean | undefined;
  startedAt: string | undefined;
  leave: () => Promise<void>;
}): void {
  const id = useId();
  const latest = useRef(leave);
  useEffect(() => {
    latest.current = leave;
  });
  // Before the paint, so no notice shows in between.
  useLayoutEffect(() => {
    if (open === false) return;
    const timer = open && startedAt ? { startedAt, leave: () => latest.current() } : null;
    useTimerLockStore.setState(({ timers }) => ({ timers: { ...timers, [id]: timer } }));
    return () =>
      useTimerLockStore.setState(({ timers }) => ({
        timers: Object.fromEntries(Object.entries(timers).filter(([key]) => key !== id)),
      }));
  }, [id, open, startedAt]);
}

/**
 * The only way out of a timer without saving it: X, Escape, Back and log out. It asks first; with
 * no open timer, `onLeft` runs at once.
 */
export function askToLeave({
  timer,
  onLeft,
  onStay,
}: {
  /** One that does not lock, such as a run started on another device; the open one by default. */
  timer?: LeavableTimer;
  onLeft?: () => void;
  onStay?: () => void;
} = {}): void {
  const target = timer ?? lockingTimer(useTimerLockStore.getState());
  if (!target) {
    onLeft?.();
    return;
  }
  useTimerLockStore.setState({
    question: { timer: target, locks: timer === undefined, onLeft, onStay },
  });
}

const waiting: (() => void)[] = [];

/** Runs a notice now, or once no timer holds the notices. */
export function whenUnlocked(notice: () => void): void {
  if (areNoticesHeld()) waiting.push(notice);
  else notice();
}

/** Shows the notices that waited; the shell calls it when the lock ends. */
export function releaseNotices(): void {
  if (areNoticesHeld()) return;
  waiting.splice(0).forEach((notice) => notice());
}
