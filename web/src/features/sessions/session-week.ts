import { blockProgress, isClosed, type SessionBlock } from '@/features/sessions/session-blocks';
import type { components } from '@/shared/api/schema.gen';
import { type LocalDate, todayIn } from '@/shared/lib/dates';

type FocusSession = components['schemas']['FocusSession'];

interface PlannedTime {
  /** Of a habit or of a day. */
  id: string;
  focusedMinutes: number;
  scheduledMinutes: number;
}

export interface SessionWeek {
  /** The blocks of the week, by start. */
  blocks: SessionBlock[];
  /** How many of them have focused time; never more than there are. */
  done: number;
  /** How many ended without any. */
  missed: number;
  focusedMinutes: number;
  scheduledMinutes: number;
  /**
   * A block of two habits is planned time of both, and its session of one, so these can add up to
   * more than the week.
   */
  byHabit: PlannedTime[];
  /** The days with planned or focused time, in order. */
  byDay: (PlannedTime & { id: LocalDate })[];
}

/** The sessions of a week against its blocks (R17), for the given habits. */
export function sessionWeek({
  blocks,
  sessions,
  habits,
  start,
  end,
  timeZone,
  now,
}: {
  blocks: readonly SessionBlock[];
  sessions: readonly FocusSession[];
  habits: readonly { id: string; start_date: LocalDate }[];
  start: LocalDate;
  end: LocalDate;
  timeZone: string;
  now: number;
}): SessionWeek {
  const dayOf = (instant: string) => todayIn(timeZone, new Date(instant));
  const inWeek = (day: LocalDate) => day >= start && day <= end;
  // The series may be older than the habit: its blocks of before were never planned.
  const planned = blocks.flatMap((block) => {
    const day = dayOf(block.start_at);
    const ids = habits
      .filter((habit) => block.habits.includes(habit.id) && habit.start_date <= day)
      .map((habit) => habit.id);
    return inWeek(day) && ids.length > 0 ? [{ ...block, habits: ids }] : [];
  });
  const closed = sessions.filter(
    (session) =>
      isClosed(session) &&
      habits.some((habit) => habit.id === session.habit) &&
      inWeek(dayOf(session.started_at)),
  );
  const progress = planned.map((block) => blockProgress(block, sessions, now));
  const timeOf = <Id extends string>(
    id: Id,
    hasBlock: (block: SessionBlock) => boolean,
    hasSession: (session: FocusSession) => boolean,
  ) => ({
    id,
    focusedMinutes: Math.floor(
      closed.filter(hasSession).reduce((total, session) => total + session.focused_seconds, 0) / 60,
    ),
    scheduledMinutes: planned.reduce(
      (total, block, index) => total + (hasBlock(block) ? (progress[index]?.planned ?? 0) : 0),
      0,
    ),
  });
  const hasTime = (time: PlannedTime) => time.focusedMinutes > 0 || time.scheduledMinutes > 0;
  const days = [
    ...new Set([
      ...planned.map((block) => dayOf(block.start_at)),
      ...closed.map((session) => dayOf(session.started_at)),
    ]),
  ].sort();
  const all = timeOf(
    'all',
    () => true,
    () => true,
  );
  return {
    blocks: planned,
    done: progress.filter(({ focused }) => focused > 0).length,
    missed: progress.filter(({ state }) => state === 'missed').length,
    focusedMinutes: all.focusedMinutes,
    scheduledMinutes: all.scheduledMinutes,
    byHabit: habits
      .map(({ id }) =>
        timeOf(
          id,
          (block) => block.habits.includes(id),
          (session) => session.habit === id,
        ),
      )
      .filter(hasTime),
    byDay: days
      .map((day) =>
        timeOf(
          day,
          (block) => dayOf(block.start_at) === day,
          (session) => dayOf(session.started_at) === day,
        ),
      )
      .filter(hasTime),
  };
}

/** Minutes in hours and minutes, such as "6 h 20 min". */
export function timeText(minutes: number, locale: string): string {
  const write = (value: number, unit: 'hour' | 'minute') =>
    new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'short' }).format(value);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [
    hours > 0 ? write(hours, 'hour') : undefined,
    rest > 0 || hours === 0 ? write(rest, 'minute') : undefined,
  ]
    .filter(Boolean)
    .join(' ');
}
