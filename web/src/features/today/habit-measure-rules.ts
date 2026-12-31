import type { TFunction } from 'i18next';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import type { Habit } from '@/features/habits/use-habits';

type Rule = Pick<Habit, 'currency' | 'kind' | 'minimum' | 'target' | 'unit'>;

export interface Level {
  /** What the day adds up to. */
  when: string;
  /** What it means for the day. */
  result: string;
}

/** What each amount of a day means, in words (R3, R4), the best result first. */
export function levelsOf(habit: Rule, t: TFunction, locale: string): Level[] {
  const { kind, minimum, target, unit } = habit;
  const amount = (value: number) => amountText(value, unit, habit.currency, t, locale);
  const result = (name: string) => t(`today:measure.result.${name}`);
  const level = (key: string, name: string, values: Record<string, string> = {}): Level => ({
    when: t(`today:measure.when.${key}`, values),
    result: result(name),
  });
  if (unit === 'yes_no')
    return kind === 'negative'
      ? [level('noRelapse', 'target'), level('relapse', 'failed')]
      : [level('done', 'target'), level('notDone', 'failed')];
  if (kind === 'negative')
    return [
      target === 0
        ? level('nothing', 'target')
        : level('upTo', 'target', { amount: amount(target) }),
      ...(minimum > target
        ? [level('between', 'limit', { from: amount(target), to: amount(minimum) })]
        : []),
      level('moreThan', 'failed', { amount: amount(minimum) }),
    ];
  return [
    level('from', 'target', { amount: amount(target) }),
    ...(minimum < target
      ? [level('fromBelow', 'minimum', { from: amount(minimum), to: amount(target) })]
      : []),
    level('lessThan', 'failed', { amount: amount(minimum) }),
  ];
}

/** How many days a period needs, for the habits judged over more than a day (R3). */
export function periodRule(
  habit: Pick<Habit, 'frequency' | 'kind' | 'times_per_period'>,
  t: TFunction,
): string | undefined {
  const { frequency, times_per_period: count } = habit;
  if (frequency === 'daily') return undefined;
  const times = habit.kind === 'negative' ? 'timesQuit' : 'times';
  if (count) return t(`today:measure.period.${times}`, { count, context: frequency });
  return t(
    `today:measure.period.${frequency === 'monthly' || frequency === 'quarterly' ? 'most' : 'all'}`,
  );
}
