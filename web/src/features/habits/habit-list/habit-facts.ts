import type { HabitCardNotice } from '@mikairo/ui';
import type { TFunction } from 'i18next';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import type { HabitEntry } from '@/features/habits/habit-list/habit-links';
import { reviewReasons } from '@/features/habits/habit-list/habit-review';
import { formatLocalDate } from '@/shared/lib/dates';

const shortDate = { day: 'numeric', month: 'short', year: 'numeric' } as const;

/** What the habit feeds, as the card opens it. */
export interface HabitTarget {
  label: string;
  /** The summary it opens; nothing when it feeds none. */
  opens?: { kind: 'goal' | 'objective'; id: string; title: string };
}

export interface HabitFacts {
  /** The minimum and the target, or the limit and the ideal; none for a yes or no habit. */
  rules: string[];
  /** Nothing while what it feeds could not be read. */
  target: HabitTarget | undefined;
  horizon: string | undefined;
  /** What to review first, then the change that waits for the next period. */
  notices: HabitCardNotice[];
}

function targetOf({ goal, objective }: HabitEntry, t: TFunction): HabitTarget | undefined {
  if (goal)
    return {
      label: t('habitList:card.goal', { title: goal.title }),
      opens: { kind: 'goal', id: goal.id, title: goal.title },
    };
  if (goal === undefined) return undefined;
  if (objective)
    return {
      label: t('habitList:card.objective', { title: objective.title }),
      opens: { kind: 'objective', id: objective.id, title: objective.title },
    };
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
    rules,
    target: targetOf(entry, t),
    horizon:
      habit.status === 'active' && habit.current_horizon
        ? t('habitList:card.horizon', { date: date(habit.current_horizon.end_date) })
        : undefined,
    notices: [
      ...reviewReasons(entry).map((reason) => ({
        label: t(`habitList:review.${reason}`),
        tone: 'warning' as const,
      })),
      ...(pending
        ? [
            {
              label: t('habitList:card.pending', { date: date(pending.effective_from) }),
              tone: 'info' as const,
            },
          ]
        : []),
    ],
  };
}
