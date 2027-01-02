import { create } from 'zustand';
import type { components } from '@/shared/api/schema.gen';
import { db } from '@/shared/offline/db';
import { writeLocal } from '@/shared/offline/outbox';
import { addToPlan, type DraftEntry } from '@/features/sessions/session-plan';
import { computeTimer, type TimerConfig, type TimerInput } from '@/features/sessions/timer';

type FocusSession = components['schemas']['FocusSession'];

export interface ActiveSession extends TimerInput {
  id: string;
  habitId: string;
  habitTitle: string;
  eventInstance: string | null;
  presetId: string | null;
  createdAt: string;
  /** The end of the calendar block it runs in (epoch ms): counting stops there (decision 3). */
  blockEnd?: number | null;
}

/** The instant the session counts to: now, or the block's end once it passed. */
export function countedNow(session: Pick<ActiveSession, 'blockEnd'>, now: number): number {
  return session.blockEnd ? Math.min(now, session.blockEnd) : now;
}

const STORAGE_KEY = 'active_session';

async function persist(session: ActiveSession | null): Promise<void> {
  if (session) await db.ui_state.put({ key: STORAGE_KEY, value: session });
  else await db.ui_state.delete(STORAGE_KEY);
}

function toRow(session: ActiveSession, status: FocusSession['status'], now: number): FocusSession {
  const state = computeTimer(session, now);
  const kept = status !== 'abandoned';
  const iso = new Date(now).toISOString();
  return {
    id: session.id,
    habit: session.habitId,
    event_instance: session.eventInstance,
    preset: session.presetId,
    config: session.config,
    started_at: new Date(session.startedAt).toISOString(),
    ended_at: status === 'in_progress' ? null : iso,
    focused_seconds: kept ? state.focusedSec : 0,
    cycles_completed: kept ? state.cyclesCompleted : 0,
    status,
    source: 'timer',
    note: null,
    planned_items: 0,
    done_items: 0,
    plan_progress_pct: null,
    is_deleted: false,
    created_at: session.createdAt,
    updated_at: iso,
  };
}

interface SessionStore {
  active: ActiveSession | null;
  /** The last session left without saving, which has no summary. */
  left: string | null;
  restored: boolean;
  restore: () => Promise<void>;
  start: (input: {
    habitId: string;
    habitTitle: string;
    config: TimerConfig;
    presetId: string | null;
    eventInstance: string | null;
    blockEnd?: number | null;
    plan?: DraftEntry[];
  }) => Promise<string>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  skipBreak: () => Promise<void>;
  /** Moves the end of its block: the event changed in the calendar, or its block is now known. */
  followBlock: (eventInstance: string, blockEnd: number) => Promise<void>;
  /**
   * Closes the session: `completed` when the planned cycles are done or its block ended,
   * `interrupted` otherwise (R16), with the time counted until the block's end at most.
   */
  end: () => Promise<{ id: string; status: FocusSession['status'] } | null>;
  /**
   * Closes the session as `abandoned`, without its time (decision 8); what was ticked in its plan
   * stays done. The server settles the coins.
   */
  leave: () => Promise<void>;
}

/**
 * The running focus session (at most one per user, R15). Persisted in
 * IndexedDB so a reload restores it; its FocusSession row goes through the
 * outbox (created `in_progress`, closed with its focused seconds).
 */
export const useSessionStore = create<SessionStore>((set, get) => ({
  active: null,
  left: null,
  restored: false,
  restore: async () => {
    const stored = (await db.ui_state.get(STORAGE_KEY))?.value as ActiveSession | undefined;
    set({ active: stored ?? null, restored: true });
  },
  start: async ({ habitId, habitTitle, config, presetId, eventInstance, blockEnd, plan }) => {
    const now = Date.now();
    const session: ActiveSession = {
      id: crypto.randomUUID(),
      habitId,
      habitTitle,
      eventInstance,
      presetId,
      config,
      startedAt: now,
      pauses: [],
      skips: [],
      createdAt: new Date(now).toISOString(),
      blockEnd: blockEnd ?? null,
    };
    // The session goes into the outbox before its plan rows, so it reaches the server first.
    await writeLocal('focus_session', 'upsert', toRow(session, 'in_progress', now));
    if (plan?.length) await addToPlan(session.id, plan);
    await persist(session);
    set({ active: session });
    return session.id;
  },
  pause: async () => {
    const active = get().active;
    if (!active || active.pauses.some((p) => p.end === null)) return;
    const next = { ...active, pauses: [...active.pauses, { start: Date.now(), end: null }] };
    await persist(next);
    set({ active: next });
  },
  resume: async () => {
    const active = get().active;
    if (!active) return;
    const now = Date.now();
    const next = {
      ...active,
      pauses: active.pauses.map((p) => (p.end === null ? { ...p, end: now } : p)),
    };
    await persist(next);
    set({ active: next });
  },
  skipBreak: async () => {
    const active = get().active;
    if (!active) return;
    const state = computeTimer(active, Date.now());
    if (state.phase !== 'break') return;
    const next = { ...active, skips: [...active.skips, state.activeMs] };
    await persist(next);
    set({ active: next });
  },
  followBlock: async (eventInstance, blockEnd) => {
    const active = get().active;
    if (!active) return;
    const next = { ...active, eventInstance, blockEnd };
    set({ active: next });
    await persist(next);
  },
  end: async () => {
    const active = get().active;
    if (!active) return null;
    const now = countedNow(active, Date.now());
    const closed = {
      ...active,
      pauses: active.pauses.map((p) => (p.end === null ? { ...p, end: now } : p)),
    };
    const state = computeTimer(closed, now);
    const blockEnded = Boolean(active.blockEnd && now >= active.blockEnd);
    const status: FocusSession['status'] =
      blockEnded || state.cyclesCompleted >= closed.config.cycles ? 'completed' : 'interrupted';
    await writeLocal('focus_session', 'upsert', toRow(closed, status, now));
    await persist(null);
    set({ active: null });
    return { id: closed.id, status };
  },
  leave: async () => {
    const active = get().active;
    if (!active) return;
    await writeLocal('focus_session', 'upsert', toRow(active, 'abandoned', Date.now()));
    await persist(null);
    set({ active: null, left: active.id });
  },
}));
