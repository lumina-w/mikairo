import type { Today, TodayHabit } from '@/features/today/use-today';

type DayState = TodayHabit['today']['day_state'];

/** The states of a day that count as met: from the minimum of a habit up, or within its limit. */
const MET_STATES: ReadonlySet<DayState> = new Set<DayState>(['minimum', 'partial', 'target']);

/** The day is answered by a log, also one of 0: "I did not do it" or a clean day (R3). */
export const isLogged = ({ today }: TodayHabit) => today.logs_count > 0 || today.total_value > 0;

/** Whether a habit counts in the `met` of the day's summary, by the rule of the API (`_met_today`). */
const isMet = ({ habit, today, period }: TodayHabit) => {
  if (today.day_state !== null) return MET_STATES.has(today.day_state);
  // The period of a counted habit to quit may hold with the day over its limit.
  const over = habit.kind === 'negative' && today.total_value > period.minimum;
  return period.met_minimum && !over;
};

/**
 * A habit to quit with no answer yet. The API already takes its day as clean, which it is once the
 * day closes (R4); until then Today asks for the answer and does not count it (flow 08).
 */
const isUnanswered = (item: TodayHabit) => item.habit.kind === 'negative' && !isLogged(item);

/** Whether a habit counts as met on the day on screen; `closed` once that day is over. */
export const countsAsMet = (item: TodayHabit, closed: boolean) =>
  isMet(item) && (closed || !isUnanswered(item));

const metOf = (habits: readonly TodayHabit[], closed: boolean) =>
  habits.filter((item) => item.is_due_today && countsAsMet(item, closed)).length;

export interface DayGroup {
  id: 'build' | 'quit' | 'tasks';
  done: number;
  total: number;
}

/**
 * What the day is made of: the habits to build and to quit that are due, which add up to its
 * summary, and its tasks, which the summary leaves out. A group with nothing in it is left out.
 */
export function dayBreakdown(
  { habits, tasks }: Pick<Today, 'habits' | 'tasks'>,
  closed: boolean,
): DayGroup[] {
  const due = habits.filter((item) => item.is_due_today);
  const quit = due.filter((item) => item.habit.kind === 'negative');
  const build = due.filter((item) => item.habit.kind !== 'negative');
  const groups: DayGroup[] = [
    { id: 'build', done: metOf(build, closed), total: build.length },
    { id: 'quit', done: metOf(quit, closed), total: quit.length },
    { id: 'tasks', done: tasks.filter((task) => task.done_at).length, total: tasks.length },
  ];
  return groups.filter((group) => group.total > 0);
}

/** How many habits a day counts as met only because they wait for an answer. */
export const unansweredIn = ({ habits }: Pick<Today, 'habits'>, closed: boolean) =>
  metOf(habits, true) - metOf(habits, closed);

/** The figures of the day's summary, without the habits to quit that wait for an answer. */
export function daySummary(day: Pick<Today, 'habits' | 'summary'>, closed: boolean) {
  const { due, met: counted } = day.summary;
  const met = Math.max(counted - unansweredIn(day, closed), 0);
  return { due, met, pending: due - met };
}

/**
 * The day after a local write to one of its habits: the summary moves with the habit, so the two
 * keep adding up until the server's answer replaces them. It keeps the count of the API.
 */
export function withHabit(
  day: Today,
  habitId: string,
  update: (item: TodayHabit) => TodayHabit,
): Today {
  const habits = day.habits.map((item) => (item.habit.id === habitId ? update(item) : item));
  const { due } = day.summary;
  const moved = day.summary.met + metOf(habits, true) - metOf(day.habits, true);
  const met = Math.min(Math.max(moved, 0), due);
  return { ...day, habits, summary: { ...day.summary, met, pending: due - met } };
}
