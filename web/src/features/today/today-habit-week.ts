import type { HabitCardDay, HabitCardProps, HabitCardStatus } from '@mikairo/ui';
import type { TFunction } from 'i18next';
import type { TodayHabit } from '@/features/today/use-today';
import type { components } from '@/shared/api/schema.gen';
import { formatLocalDate } from '@/shared/lib/dates';
import { dayState } from '@/shared/rules/r3-r4-evaluation';

type DayCell = components['schemas']['DayCell'];
type DayWord = 'done' | 'failed' | 'kept' | 'not-scheduled' | 'scheduled';

const MET: ReadonlySet<string> = new Set(['minimum', 'partial', 'target', 'protected']);
const MET_ON_SCREEN: ReadonlySet<HabitCardStatus> = new Set(['goal-met', 'min-met', 'protected']);

/** How a day went, in the word its dot is read with. */
function wordOf(item: TodayHabit, cell: DayCell): DayWord {
  const { habit, period } = item;
  const met = habit.kind === 'negative' ? 'kept' : 'done';
  if (cell.status === 'not_due') return 'not-scheduled';
  // A habit of so many times a week only says that the day has a log; its amount says if it counts.
  if (cell.status === 'logged') {
    const rule = { ...habit, minimum: period.minimum, target: period.target };
    return dayState(rule, cell.total_value) === 'failed' ? 'failed' : met;
  }
  if (MET.has(cell.status)) return met;
  return cell.status === 'failed' ? 'failed' : 'scheduled';
}

/**
 * The seven days of the week of a habit (flow 08) from the cells of `GET /week`. The day on screen
 * follows its status, which a local log changes at once, so it stays right offline.
 */
export function habitWeek(
  item: TodayHabit,
  cells: readonly DayCell[],
  day: string,
  status: HabitCardStatus,
  t: TFunction,
  locale: string,
): NonNullable<HabitCardProps['week']> {
  const { habit, period } = item;
  const words = cells.map((cell): DayWord => {
    if (cell.date !== day) return wordOf(item, cell);
    if (MET_ON_SCREEN.has(status)) return habit.kind === 'negative' ? 'kept' : 'done';
    if (cell.status === 'not_due') return 'not-scheduled';
    return status === 'missed' || status === 'over-limit' ? 'failed' : 'scheduled';
  });
  const isMet = (word: DayWord) => word === 'done' || word === 'kept';
  const met = words.filter(isMet).length;
  const due = words.filter((word) => word !== 'not-scheduled').length;
  return {
    days: cells.map((cell, index): HabitCardDay => {
      const word = words[index] ?? 'scheduled';
      return {
        letter: formatLocalDate(cell.date, locale, { weekday: 'narrow' }),
        state: isMet(word) ? 'done' : word === 'not-scheduled' ? 'not-scheduled' : 'scheduled',
        label: t(`card.day.${word}`, {
          day: formatLocalDate(cell.date, locale, { weekday: 'long' }),
        }),
      };
    }),
    // The week of a longer period has no number of its own to reach.
    summary:
      period.horizon === 'week'
        ? t('card.weekCount', { met: period.met_occurrences, due: period.due_occurrences })
        : period.horizon === 'day'
          ? t('card.weekCount', { met, due })
          : t('card.weekDays', { count: met }),
  };
}
