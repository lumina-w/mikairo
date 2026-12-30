import type { TFunction } from 'i18next';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { frequencyText } from '@/features/habits/habit-detail/habit-frequency';
import type { HabitEntry } from '@/features/habits/habit-list/habit-links';
import { reviewReasons } from '@/features/habits/habit-list/habit-review';
import { formatLocalDate } from '@/shared/lib/dates';

const shortDate = { day: 'numeric', month: 'short', year: 'numeric' } as const;

/** What the habit feeds, as the card links it. */
export interface HabitTarget {
  label: string;
  /** Nothing when there is none to open. */
  to?: string;
}

export interface HabitFacts {
  frequency: string;
  /** The minimum and the target, or the limit and the ideal; none for a yes or no habit. */
  rules: string[];
  /** Nothing while what it feeds could not be read. */
  target: HabitTarget | undefined;
  horizon: string | undefined;
  /** What to review first, then the change that waits for the next period. */
  notices: string[];
}

function targetOf({ goal, objective }: HabitEntry, t: TFunction): HabitTarget | undefined {
  // A sub-goal has no page: its parent does.
  if (goal) return { label: goal.title, to: `/goals/${goal.parent.id}` };
  if (goal === undefined) return undefined;
  if (objective) return { label: objective.title, to: `/vision/objectives/${objective.id}` };
  return objective === null ? { label: t('habitList:none.goal') } : undefined;
}

/** What a habit of the list page says besides its title, area and streak (flow 07). */
export function habitFacts(entry: HabitEntry, t: TFunction, locale: string): HabitFacts {
  const { habit } = entry;
  const amount = (value: number) => amountText(value, habit.unit, habit.currency, t, locale);
  const date = (value: string) => formatLocalDate(value, locale, shortDate);
  const quit = habit.kind === 'negative';
  const rules =
    habit.unit === 'yes_no'
      ? []
      : [
          t(`habitList:card.${quit ? 'limit' : 'minimum'}`, { amount: amount(habit.minimum) }),
          ...(habit.target === habit.minimum
            ? []
            : [t(`habitList:card.${quit ? 'ideal' : 'target'}`, { amount: amount(habit.target) })]),
        ];
  const pending = habit.status === 'active' ? habit.scheduled_config : null;
  return {
    frequency: frequencyText(habit, t),
    rules,
    target: targetOf(entry, t),
    horizon:
      habit.status === 'active' && habit.current_horizon
        ? t('habitList:card.horizon', { date: date(habit.current_horizon.end_date) })
        : undefined,
    notices: [
      ...reviewReasons(entry).map((reason) => t(`habitList:review.${reason}`)),
      ...(pending ? [t('habitList:card.pending', { date: date(pending.effective_from) })] : []),
    ],
  };
}
