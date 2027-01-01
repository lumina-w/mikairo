import type { TodaySaving } from '@/features/savings/use-savings';
import type { LocalDate } from '@/shared/lib/dates';

/**
 * Whether a plan asks for nothing by today: its period has its amount, or the day to put it aside
 * is still ahead. It is the opposite of what makes the API list a plan in `contributions`.
 */
export const isUpToDate = (
  { amount, due_on: dueOn }: Pick<TodaySaving, 'amount' | 'due_on'>,
  today: LocalDate,
) => amount === 0 || dueOn === null || dueOn > today;

/** How many plans ask for nothing by today. */
export const countUpToDate = (savings: readonly TodaySaving[], today: LocalDate) => ({
  done: savings.filter((line) => isUpToDate(line, today)).length,
  total: savings.length,
});

/** The nearest date first; a plan with nothing due goes last. */
export const byDueOn = (a: TodaySaving, b: TodaySaving) =>
  (a.due_on ?? '9999').localeCompare(b.due_on ?? '9999');
