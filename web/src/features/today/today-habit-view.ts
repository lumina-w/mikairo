import type { HabitCardStatus } from '@mikairo/ui';
import { isTimed } from '@/features/stopwatch/stopwatch-time';
import { isLogged } from '@/features/today/day-progress';
import type { DayOnScreen } from '@/features/today/today-habit-progress';
import {
  type BlockStart,
  blockInTheWay,
  blockRuns,
  blocksInOrder,
  blockStart,
} from '@/features/today/today-order';
import type { Today, TodayHabit } from '@/features/today/use-today';
import { dayState } from '@/shared/rules/r3-r4-evaluation';

type CalendarBlock = Today['calendar_blocks'][number];

/** What the status of the day says in words; each one is a text of `today:state`. */
export type HabitDayState =
  | 'clean'
  | 'ended'
  | 'inProgress'
  | 'later'
  | 'minimum'
  | 'noLog'
  | 'noLogYesNo'
  | 'noRelapse'
  | 'noBlock'
  | 'notDone'
  | 'now'
  | 'over'
  | 'pending'
  | 'protected'
  | 'relapse'
  | 'starts'
  | 'target'
  | 'unlogged'
  | 'within';

/** A way to log the day, or to change its answer. */
export type HabitAction =
  | 'change'
  | 'clean'
  | 'done'
  | 'log'
  | 'logUse'
  | 'noRelapse'
  | 'notDone'
  | 'relapse'
  | 'serving'
  | 'session'
  | 'stopwatch'
  | 'viewSession';

export interface HabitView {
  status: HabitCardStatus;
  state: HabitDayState;
  /** In order of importance, the main one first. */
  actions: readonly HabitAction[];
  /** Why no action works: only today takes logs and sessions (R1). */
  closed?: Exclude<DayOnScreen, 'today'>;
  /** The block of a calendar habit that day: the one running, the next one or the last one. */
  block?: CalendarBlock;
  /** Whether its session can start now, or why not; only with the action `session`. */
  start?: BlockStart | 'noBlock';
  /** The title of the block that keeps its session from starting (R15). */
  clash?: string;
}

export interface HabitMoment {
  when: DayOnScreen;
  /** The blocks of the day, of any habit. */
  blocks: readonly CalendarBlock[];
  /** The current instant and the one the day was read at, in ms. */
  now: number;
  readAt: number;
  /** Whether a session of this habit is running on the device. */
  running: boolean;
}

/** The result of the day: its total against the levels of a day, which every form shares (R3, R4). */
function resultOf(item: TodayHabit, when: DayOnScreen): Pick<HabitView, 'state' | 'status'> {
  const { habit, period, today } = item;
  const total = today.total_value;
  const level = dayState({ ...habit, minimum: period.minimum, target: period.target }, total);
  // The server keeps a failed day met only when a freeze covers it (R19).
  if (
    when === 'past' &&
    period.horizon === 'day' &&
    today.day_state === 'failed' &&
    period.met_minimum &&
    (habit.kind === 'negative' || total === 0)
  )
    return { status: 'protected', state: 'protected' };
  if (habit.kind === 'negative') {
    const yesNo = habit.unit === 'yes_no';
    if (!isLogged(item)) return { status: 'pending', state: yesNo ? 'noLogYesNo' : 'noLog' };
    if (total === 0) return { status: 'goal-met', state: yesNo ? 'noRelapse' : 'clean' };
    if (level === 'failed') return { status: 'over-limit', state: yesNo ? 'relapse' : 'over' };
    return { status: level === 'target' ? 'goal-met' : 'min-met', state: 'within' };
  }
  if (total > 0) {
    if (level === 'target') return { status: 'goal-met', state: 'target' };
    if (level !== 'failed') return { status: 'min-met', state: 'minimum' };
    return { status: 'in-progress', state: 'inProgress' };
  }
  return isLogged(item)
    ? { status: 'missed', state: 'notDone' }
    : { status: 'pending', state: when === 'past' ? 'unlogged' : 'pending' };
}

function calendarView(item: TodayHabit, moment: HabitMoment): HabitView {
  const { when, now, readAt, running } = moment;
  const own = moment.blocks.filter((block) => block.habits.includes(item.habit.id));
  const current = own.map((block) => ({ ...block, in_progress: blockRuns(block, now, readAt) }));
  const next = blocksInOrder(current, now);
  // Of the blocks already over, the last one.
  const block =
    next.find((entry) => entry.in_progress || Date.parse(entry.end_at) > now) ?? next.at(-1);
  const open = block && (block.in_progress || Date.parse(block.end_at) > now);
  const state: HabitDayState = running
    ? 'now'
    : !block
      ? 'noBlock'
      : !open
        ? 'ended'
        : block.in_progress || Date.parse(block.start_at) <= now
          ? 'now'
          : 'starts';
  const result = resultOf(item, when);
  const clash = block && blockInTheWay(block, moment.blocks)?.title;
  return {
    ...(item.today.total_value > 0 || result.state === 'protected'
      ? result
      : { status: running ? ('in-progress' as const) : ('pending' as const), state }),
    actions: when === 'today' && running ? ['viewSession'] : ['session'],
    ...(when === 'today' ? {} : { closed: when }),
    ...(block ? { block } : {}),
    ...(clash ? { clash } : {}),
    ...(when === 'today' && !running
      ? { start: block ? blockStart(block, now, moment.blocks) : ('noBlock' as const) }
      : {}),
  };
}

/** The ways to log a day, from the unit, the serving and what is already logged. */
function loggingOf(item: TodayHabit): HabitAction[] {
  const { habit } = item;
  const quit = habit.kind === 'negative';
  if (habit.unit === 'yes_no') {
    if (isLogged(item)) return ['change'];
    return quit ? ['noRelapse', 'relapse'] : ['done', 'notDone'];
  }
  // A habit to quit always offers its day with nothing (owner, 30-12-2026).
  if (quit) return isLogged(item) ? ['logUse'] : ['logUse', 'clean'];
  // A habit of one log a day refuses the stopwatch once it has one (`day_already_logged`).
  if (isTimed(habit) && (habit.repeatable || !isLogged(item))) return ['stopwatch', 'log'];
  if (habit.repeatable && habit.serving) return ['serving', 'log'];
  return isLogged(item) ? ['log'] : ['log', 'notDone'];
}

/**
 * How a habit stands on the day on screen and what can be done with it (flow 08): the only place
 * that decides it, for the card, the row of the list and the detail. The status answers for the
 * day; a week or a month in course shows in the bar.
 */
export function habitView(item: TodayHabit, moment: HabitMoment): HabitView {
  if (item.habit.link_type === 'calendar') return calendarView(item, moment);
  const result = resultOf(item, moment.when);
  const actions = loggingOf(item);
  if (moment.when === 'today') return { ...result, actions };
  const early = moment.when === 'later' && result.status === 'pending';
  return {
    ...(early ? { status: 'pending', state: 'later' } : result),
    actions,
    closed: moment.when,
  };
}
