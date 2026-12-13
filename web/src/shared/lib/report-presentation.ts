import type { components } from '@/shared/api/schema.gen';

type WeeklyReport = components['schemas']['WeeklyReport'];
type WeeklyReportHabit = components['schemas']['WeeklyReportHabit'];

/**
 * Share of the scheduled days of the week's daily habits that closed with the
 * minimum (`days_met / days_due`, R11); null when no daily period was due, so
 * the line is hidden.
 */
export function reportDaysRatio(
  summary: Pick<WeeklyReport['payload']['summary'], 'days_due' | 'days_met'>,
): number | null {
  return summary.days_due > 0 ? summary.days_met / summary.days_due : null;
}

export type HabitVerdict = 'goal' | 'met' | 'near' | 'clean';

/** Verdict of a habit row: clean week for a habit to quit, goal or minimum met, or near miss. */
export function habitVerdict(habit: WeeklyReportHabit): HabitVerdict {
  if (habit.kind === 'negative') {
    return habit.clean_days !== null && habit.clean_days === habit.due_days
      ? 'clean'
      : habit.met_minimum
        ? 'met'
        : 'near';
  }
  if (habit.met_target) return 'goal';
  return habit.met_minimum ? 'met' : 'near';
}
