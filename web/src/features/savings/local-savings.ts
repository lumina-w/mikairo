import { expectedOn, figuresOf } from '@/features/savings/savings-math';
import type { SavingsPlanList } from '@/features/savings/use-savings';
import { isOpen } from '@/features/vision/objective-status';
import type { LocalDate, WeekRule } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/** The savings plans pulled to this device, as the API answers them, or `null` when it has none. */
export async function localSavings(
  id: string,
  today: LocalDate,
  weekRule: WeekRule,
): Promise<SavingsPlanList | null> {
  const objective = await db.objectives.get(id);
  if (!objective?.currency) return null;
  const { currency } = objective;
  const rows = await db.savings_plans.where('objective').equals(id).sortBy('created_at');
  const plans = await Promise.all(
    rows.map(async (row) => ({
      ...row,
      ...figuresOf(
        row,
        currency,
        weekRule,
        await db.savings_movements.where('plan').equals(row.id).toArray(),
        today,
      ),
    })),
  );
  const checkpoints = (await db.checkpoints.where('objective').equals(id).toArray())
    .filter((row) => row.result === 'pending' && row.period_end >= today)
    .sort((a, b) => a.period_end.localeCompare(b.period_end));
  const limit = (value: number) =>
    Math.min(Math.max(value, objective.start_value ?? 0), objective.target ?? 0);
  return {
    objective: id,
    currency,
    // A year that ended is only read (R32).
    editable: isOpen(objective.status) && `${objective.year}-12-31` >= today,
    plans,
    checkpoints: plans.length
      ? checkpoints.map((row) => ({
          checkpoint: row.id,
          span: row.span,
          period_start: row.period_start,
          expected_value: row.expected_value,
          proposed_value: limit(
            plans.reduce(
              (sum, plan) => sum + expectedOn(plan, plan, weekRule, row.period_end, today),
              0,
            ),
          ),
        }))
      : [],
  };
}
