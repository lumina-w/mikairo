import type { SavingsPlan } from '@/features/savings/savings-math';
import type { SavingsMovement } from '@/features/savings/savings-movements';
import type { LocalDate } from '@/shared/lib/dates';

/** What something had at the end of a day. */
export interface DatedValue {
  local_date: LocalDate;
  value: number;
}

/**
 * What several plans had together at the end of each day that changed it, oldest first: a plan adds
 * what it started with on its first day, then each of its movements.
 */
export function savedByDay(
  plans: readonly Pick<SavingsPlan, 'first_day' | 'starting_amount'>[],
  movements: readonly Pick<SavingsMovement, 'amount' | 'local_date'>[],
): DatedValue[] {
  const changes = new Map<LocalDate, number>();
  const add = (day: LocalDate, amount: number) =>
    changes.set(day, (changes.get(day) ?? 0) + amount);
  for (const plan of plans) add(plan.first_day, plan.starting_amount);
  for (const { amount, local_date } of movements) add(local_date, amount);
  let value = 0;
  return [...changes]
    .sort(([one], [other]) => one.localeCompare(other))
    .map(([local_date, change]) => ({ local_date, value: (value += change) }));
}
