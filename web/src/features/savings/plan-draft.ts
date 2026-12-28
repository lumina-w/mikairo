import type { SavingsPlanList, SavingsPlanPreview } from '@/features/savings/use-savings';
import type { Currency, SavingsPlan } from '@/features/savings/savings-math';
import { moneyScale } from '@/features/savings/savings-text';
import type { Objective } from '@/features/vision/use-vision';
import type { LocalDate } from '@/shared/lib/dates';

export const NAME_MAX = 40;
export const MAX_PLANS = 5;
export const FREQUENCIES = ['weekly', 'biweekly', 'monthly'] as const;
export type Frequency = (typeof FREQUENCIES)[number];

/** A plan as its form edits it: amounts stay text until saved, without cents. */
export interface PlanDraft {
  name: string;
  total: string;
  starting: string;
  deadline: LocalDate;
  frequency: Frequency;
  /** An ISO weekday, or a day of the month. */
  day: number;
}

const typed = (value: number, currency: Currency) =>
  String(Math.ceil(Math.max(value, 0) / moneyScale(currency)));

/** What the objective still has no plan for: the first plan starts from all of it. */
export function newPlanDraft(
  objective: Pick<Objective, 'current_value' | 'deadline' | 'target'>,
  list: Pick<SavingsPlanList, 'plans'> | undefined,
  currency: Currency,
  today: LocalDate,
): PlanDraft {
  const plans = list?.plans ?? [];
  const covered = plans.reduce((sum, plan) => sum + plan.total, 0);
  const left = (objective.target ?? 0) - covered;
  return {
    name: '',
    total: left > 0 ? typed(left, currency) : '',
    starting: plans.length ? '0' : typed(objective.current_value ?? 0, currency),
    deadline: objective.deadline,
    frequency: 'monthly',
    day: Number(today.slice(8)),
  };
}

export const planDraftOf = (plan: SavingsPlan, currency: Currency): PlanDraft => ({
  name: plan.name,
  total: typed(plan.total, currency),
  starting: typed(plan.starting_amount, currency),
  deadline: plan.deadline,
  frequency: plan.frequency,
  day: plan.day,
});

/** The day when the frequency changes: a weekday never becomes a day of the month as it is. */
export const dayFor = (frequency: Frequency, before: PlanDraft): number =>
  (frequency === 'monthly') === (before.frequency === 'monthly') ? before.day : 1;

export type PlanProblem = 'deadline' | 'name' | 'starting' | 'total' | 'totalLow';

const whole = (value: string) => (/^\d+$/.test(value.trim()) ? Number(value.trim()) : null);

/** The first rule a draft breaks, in the order of the form. */
export function planProblem(
  draft: PlanDraft,
  { firstDay, lastDay }: { firstDay: LocalDate; lastDay: LocalDate },
): PlanProblem | undefined {
  if (!draft.name.trim()) return 'name';
  const total = whole(draft.total);
  const starting = whole(draft.starting);
  if (!total) return 'total';
  if (starting === null) return 'starting';
  if (total <= starting) return 'totalLow';
  if (!draft.deadline || draft.deadline < firstDay || draft.deadline > lastDay) return 'deadline';
  return undefined;
}

export function planBody(draft: PlanDraft, currency: Currency): SavingsPlanPreview {
  const scale = moneyScale(currency);
  return {
    name: draft.name.trim(),
    total: Number(draft.total) * scale,
    starting_amount: Number(draft.starting) * scale,
    deadline: draft.deadline,
    frequency: draft.frequency,
    day: draft.day,
  };
}
