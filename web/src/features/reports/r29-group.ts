import type { components } from '@/shared/api/schema.gen';

export type ReportHabit = components['schemas']['ReportHabit'];
export type GroupResult = components['schemas']['GroupResult'];

/** The filter dimensions of a report (decision 3); values of one dimension add up, dimensions narrow. */
export const FILTER_KEYS = [
  'polarity',
  'result',
  'area',
  'category',
  'subcategory',
  'goal',
  'label',
] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];
export type ReportFilters = Partial<Record<FilterKey, readonly string[]>>;

/** Occurrences needed: 90% of the due ones rounded up, as the server's `required_for`. */
export function requiredFor(due: number): number {
  return Math.floor((9 * due + 9) / 10);
}

/** Two decimals, half up, as the server's Decimal `_pct` and `_round` (92.855 gives 92.86). */
function round2(value: number): number {
  return Math.round(Number((value * 100).toPrecision(12))) / 100;
}

/** R29: approved when met reaches 90% of due, rounded up; at target likewise; null with nothing due. */
export function pooledState(due: number, met: number, atTarget: number): GroupResult['result'] {
  if (due <= 0) return null;
  const needed = requiredFor(due);
  if (atTarget >= needed) return 'approved_target';
  return met >= needed ? 'approved' : 'failed';
}

const approved = (result: ReportHabit['result']) =>
  result === 'approved' || result === 'approved_target';

/** The group result of some habit lines (R29); lines not evaluated stay out of the pooling. */
export function groupOf(lines: readonly ReportHabit[]): GroupResult {
  const evaluated = lines.filter((line) => line.result !== 'not_evaluated');
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  const due = sum(evaluated.map((line) => line.due));
  const met = sum(evaluated.map((line) => line.met));
  const atTarget = sum(evaluated.map((line) => line.at_target));
  const pcts = evaluated
    .map((line) => line.compliance_pct)
    .filter((pct): pct is number => pct !== null);
  const times = lines.flatMap((line) => (line.time ? [line.time] : []));
  const plans = lines.flatMap((line) => (line.plan ? [line.plan] : []));
  return {
    result: pooledState(due, met, atTarget),
    due,
    met,
    at_target: atTarget,
    required: requiredFor(due),
    compliance_pct: due > 0 ? round2((met * 100) / due) : null,
    average_pct: pcts.length ? round2(sum(pcts) / pcts.length) : null,
    habits: evaluated.length,
    habits_approved: evaluated.filter((line) => approved(line.result)).length,
    habits_not_evaluated: lines.length - evaluated.length,
    best_streak: Math.max(0, ...lines.map((line) => line.best_streak)),
    coins: sum(lines.map((line) => line.coins)),
    freezes_used: sum(lines.map((line) => line.freezes_used)),
    focused_minutes: sum(times.map((time) => time.focused_minutes)),
    scheduled_minutes: sum(times.map((time) => time.scheduled_minutes)),
    sessions: sum(plans.map((plan) => plan.sessions)),
    items_planned: sum(plans.map((plan) => plan.items_planned)),
    items_done: sum(plans.map((plan) => plan.items_done)),
    items_moved: sum(plans.map((plan) => plan.items_moved)),
    backlog_done: sum(plans.map((plan) => plan.backlog_done)),
  };
}

/** Whether a habit line falls in the chosen filters ("approved" also takes "approved at target"). */
export function matches(line: ReportHabit, filters: ReportFilters): boolean {
  return FILTER_KEYS.every((key) => {
    const chosen = filters[key];
    if (!chosen?.length) return true;
    if (key === 'result')
      return chosen.some((value) =>
        value === 'approved' ? approved(line.result) : line.result === value,
      );
    const value = line[key];
    return value !== null && chosen.includes(value);
  });
}

export function hasFilters(filters: ReportFilters): boolean {
  return FILTER_KEYS.some((key) => Boolean(filters[key]?.length));
}

/** The habit lines and the group result a report shows for some filters (decision 3). */
export function filtered(
  payload: { summary: GroupResult; habits: readonly ReportHabit[] },
  filters: ReportFilters,
): { habits: ReportHabit[]; summary: GroupResult } {
  if (!hasFilters(filters)) return { habits: [...payload.habits], summary: payload.summary };
  const habits = payload.habits.filter((line) => matches(line, filters));
  return { habits, summary: groupOf(habits) };
}
