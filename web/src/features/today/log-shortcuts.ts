import type { TFunction } from 'i18next';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { isTimed } from '@/features/stopwatch/stopwatch-time';
import type { TodayHabit } from '@/features/today/use-today';
import { sumDecimal } from '@/shared/lib/format';

/** An amount of the log sheet picked with one press, in the base unit of the habit. */
interface Shortcut {
  label: string;
  value: number;
}

/**
 * The shortcuts of the log sheet (flow 08): the day at its minimum, at its target or at nothing. A
 * habit that takes several logs a day gets what is missing for the level once it has some, and the
 * label says that it adds; every other shortcut is the total of the day.
 */
export function logShortcuts(
  item: TodayHabit,
  t: TFunction,
  locale: string,
): { label: string; options: Shortcut[] } | undefined {
  const { habit, period, today } = item;
  const quit = habit.kind === 'negative';
  const total = today.total_value;
  const adds = habit.repeatable && total > 0;
  const amount = (value: number) => amountText(value, habit.unit, habit.currency, t, locale);
  const options: Shortcut[] = [];
  const add = (label: string, value: number) => {
    if (!options.some((option) => option.value === value)) options.push({ label, value });
  };

  if (habit.unit === 'yes_no') add(t(quit ? 'card.relapse' : 'card.done'), 1);
  else if (!quit) {
    const levels = [
      ...(period.minimum < period.target ? [['minimum', period.minimum] as const] : []),
      ['target', period.target] as const,
    ];
    for (const [level, value] of levels) {
      const missing = adds ? sumDecimal([value, -total]) : value;
      if (missing <= 0) continue;
      const key = adds ? (level === 'minimum' ? 'toMinimum' : 'toTarget') : level;
      add(t(`sheet.shortcuts.${key}`, { amount: amount(missing) }), missing);
    }
  }
  // The card of a timed habit gives its place to the stopwatch.
  if (habit.repeatable && habit.serving && isTimed(habit))
    add(t('sheet.shortcuts.serving', { amount: amount(habit.serving) }), habit.serving);
  if (total === 0) add(t(quit ? 'sheet.shortcuts.none' : 'card.notDone'), 0);
  return options.length > 0
    ? { label: t(adds ? 'sheet.shortcuts.label' : 'sheet.shortcuts.labelDay'), options }
    : undefined;
}
