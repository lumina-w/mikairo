import type { Currency, SavingsPlan } from '@/features/savings/savings-math';
import type { Objective } from '@/features/vision/use-vision';
import type { LocalDate } from '@/shared/lib/dates';

/** What the sheet needs of a plan: a line of Today and a plan both give it. */
export interface MovementTarget {
  plan: string;
  name: string;
  currency: Currency;
  /** The amount it starts with, in the stored unit. */
  suggested: number;
  /** What can be taken out; without it the sheet records a contribution. */
  available?: number;
  firstDay: LocalDate;
  lastDay: LocalDate;
}

/** What the sheet needs to record a contribution to a plan of an objective. */
export const contributionTo = (
  plan: SavingsPlan,
  objective: Pick<Objective, 'currency' | 'deadline'>,
): MovementTarget => ({
  plan: plan.id,
  name: plan.name,
  currency: objective.currency ?? 'cop',
  suggested: plan.pending,
  firstDay: plan.first_day,
  lastDay: objective.deadline,
});
