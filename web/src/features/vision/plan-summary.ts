import type { SavingsPlan } from '@/features/savings/savings-math';
import type { components } from '@/shared/api/schema.gen';
import type { LocalDate } from '@/shared/lib/dates';

type Schemas = components['schemas'];
export type VisionPlan = Schemas['VisionPlan'];
export type PlanEntry = Schemas['PlanEntry'];

/** Of several savings plans, the state that most needs a look, as the API picks it. */
const STATE_ORDER: readonly Schemas['SavingsState'][] = [
  'overdue',
  'behind',
  'on_time',
  'ahead',
  'not_started',
  'complete',
];

/** What the savings plans that run in a period add up to, or `null` without one. */
export function savingsIn(
  plans: readonly SavingsPlan[],
  start: LocalDate,
  end: LocalDate,
): Schemas['PlanSavings'] | null {
  const running = plans.filter((plan) => plan.first_day <= end && plan.deadline >= start);
  if (running.length === 0) return null;
  return {
    plans: running.length,
    pending: running.reduce((sum, plan) => sum + plan.pending, 0),
    balance: running.reduce((sum, plan) => sum + plan.balance, 0),
    state: STATE_ORDER.find((state) => running.some((plan) => plan.state === state)) ?? 'on_time',
  };
}

/** The done, total and late tasks of a list. */
export function countTasks(
  tasks: readonly Pick<Schemas['Task'], 'done_at' | 'due_date'>[],
  today: LocalDate,
): Schemas['PlanTasks'] {
  return {
    done: tasks.filter((task) => task.done_at).length,
    total: tasks.length,
    late: tasks.filter((task) => !task.done_at && task.due_date && task.due_date < today).length,
  };
}

/** Whether something of the objective is late or behind, which goes first in the plan. */
export const needsLook = ({ checkpoints, savings }: PlanEntry): boolean =>
  checkpoints.some(({ tasks }) => tasks.late > 0) ||
  savings?.state === 'behind' ||
  savings?.state === 'overdue';
