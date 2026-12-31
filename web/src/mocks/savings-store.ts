import { expectedOn, figuresOf, type SavingsPlanRow } from '@/features/savings/savings-math';
import { isOpen } from '@/features/vision/objective-status';
import { withSaved } from '@/features/savings/use-savings';
import { example } from '@/mocks/examples';
import type { components } from '@/shared/api/schema.gen';
import { todayIn } from '@/shared/lib/dates';

type Schemas = components['schemas'];
type Movement = Schemas['SavingsMovement'];

/** The savings plans of the mocked account by objective and what was put in them (flow 24). */
export const savingsPlans = new Map<string, SavingsPlanRow[]>();
export let savingsMovements: Movement[] = [];
/** The contributions of Today, which has a plan of its own in the example of the contract. */
export let todayContributions: Schemas['TodayContribution'][] = [];
export let todaySavings: Schemas['TodaySaving'][] = [];

export function resetMockSavings(): void {
  savingsPlans.clear();
  savingsMovements = [];
  todayContributions = structuredClone(example<Schemas['Today']>('getToday').contributions);
  todaySavings = structuredClone(example<Schemas['Today']>('getToday').savings);
}
resetMockSavings();

export const mockToday = () => todayIn('America/Bogota');

export function mockPlan(id: string) {
  for (const [objective, plans] of savingsPlans) {
    const plan = plans.find((item) => item.id === id);
    if (plan) return { objective, plan };
  }
  return null;
}

export const movementsOf = (plan: string) =>
  savingsMovements
    .filter((row) => row.plan === plan)
    .sort((a, b) => b.local_date.localeCompare(a.local_date));

export const mockSavedOf = (objective: string): number | null => {
  const plans = savingsPlans.get(objective) ?? [];
  if (plans.length === 0) return null;
  return plans.reduce(
    (sum, plan) =>
      movementsOf(plan.id).reduce((total, row) => total + row.amount, sum + plan.starting_amount),
    0,
  );
};

/** The list the API answers, worked out for today. */
export function mockSavings(
  objective: Schemas['Objective'],
  plans: readonly SavingsPlanRow[] = savingsPlans.get(objective.id) ?? [],
): Schemas['SavingsPlanList'] {
  const today = mockToday();
  const currency = objective.currency ?? 'cop';
  const rows = plans.map((plan) => ({
    ...plan,
    ...figuresOf(plan, currency, 0, movementsOf(plan.id), today),
  }));
  return {
    objective: objective.id,
    currency,
    editable: isOpen(objective.status) && objective.year >= Number(today.slice(0, 4)),
    plans: rows,
    checkpoints: rows.length
      ? objective.checkpoints
          .filter((row) => row.closed_at === null && row.period_end >= today)
          .map((row) => ({
            checkpoint: row.id,
            span: row.span,
            period_start: row.period_start,
            expected_value: row.expected_value,
            proposed_value: Math.min(
              rows.reduce((sum, plan) => sum + expectedOn(plan, plan, 0, row.period_end, today), 0),
              objective.target ?? 0,
            ),
          }))
      : [],
  };
}

/** Writes a movement, or answers `null` when the plan would have less than zero. */
export function saveMockMovement(
  movement: Omit<Movement, 'created_at' | 'updated_at'>,
): Movement | null {
  const known = mockPlan(movement.plan);
  if (known) {
    const saved = movementsOf(movement.plan).reduce(
      (sum, row) => sum + row.amount,
      known.plan.starting_amount,
    );
    if (saved + movement.amount < 0) return null;
  }
  const at = new Date().toISOString();
  const row = { ...movement, created_at: at, updated_at: at };
  savingsMovements = [...savingsMovements, row];
  todayContributions = todayContributions
    .map((line) =>
      line.plan === row.plan ? { ...line, amount: line.amount - Math.max(row.amount, 0) } : line,
    )
    .filter((line) => line.amount > 0);
  todaySavings = withSaved(todaySavings, row);
  return row;
}

export function dropMockMovements(match: (row: Movement) => boolean): void {
  savingsMovements = savingsMovements.filter((row) => !match(row));
}
