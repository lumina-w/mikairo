import type { PeriodResult } from '@/features/habits/use-habit-detail';

/** The results of the habit's own horizon, the latest first. */
export function closedResults(results: readonly PeriodResult[]): PeriodResult[] {
  return results
    .filter((result) => result.is_primary)
    .sort((a, b) => b.period_start.localeCompare(a.period_start));
}
