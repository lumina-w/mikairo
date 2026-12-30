import { type GoalDraft, newMetric } from '@/features/goals/goal-draft';
import { unitScale } from '@/features/goals/goal-metric-format';
import type { Checkpoint, Objective } from '@/features/vision/use-vision';

/**
 * The goal of the quarter a checkpoint starts (flow 21, step 7): the objective's area and texts, a
 * metric from its current value to what the checkpoint expects, and the habits it already has.
 */
export function checkpointGoalDraft(objective: Objective, checkpoint: Checkpoint): GoalDraft {
  const metric = {
    ...newMetric(),
    title: objective.title,
    currency: objective.currency ?? 'cop',
  };
  const text = (value: number) => String(Math.round(value / unitScale(objective)));
  const expected = checkpoint.expected_value;
  const current = objective.current_value ?? objective.start_value ?? 0;
  // Its savings plans already say what is saved: the goal reads what the period still needs.
  const saving = objective.savings_plans > 0 && expected !== null && expected > current;
  return {
    objective: objective.id,
    area: objective.area,
    category: '',
    title: objective.title,
    why: objective.why,
    verification: objective.verification ?? checkpoint.expected_text ?? '',
    deadline:
      objective.deadline < checkpoint.period_end ? objective.deadline : checkpoint.period_end,
    notes: '',
    metrics: [
      saving
        ? {
            ...metric,
            kind: 'process',
            source: 'savings_total',
            minimum: text(expected - current),
            target: text(expected - current),
          }
        : objective.unit && expected !== null
          ? {
              ...metric,
              unit: objective.unit,
              direction: objective.direction ?? 'up',
              start: text(current),
              minimum: text(expected),
              target: text(expected),
            }
          : metric,
    ],
    habits: checkpoint.habits,
  };
}
