import type { components } from '@/shared/api/schema.gen';
import {
  type GroupResult,
  groupOf,
  hasFilters,
  type ReportFilters,
  type ReportHabit,
} from '@/features/reports/r29-group';

type S = components['schemas'];
export type ReportGroup = S['ReportGroup'];
export type ReportHeatmapDay = S['ReportHeatmapDay'];
export type ReportGoal = S['ReportGoal'];

export const BRANCH_KINDS = ['area', 'category', 'subcategory'] as const;
export type BranchKind = (typeof BRANCH_KINDS)[number];
const isBranch = (kind: string): kind is BranchKind =>
  (BRANCH_KINDS as readonly string[]).includes(kind);

export interface Branch extends GroupResult {
  kind: BranchKind;
  key: string;
}

/**
 * The branches of the tree with habits in the view, in the server's tree order: the stored groups
 * as they are without filters, pooled again from the chosen lines with them (decision 3).
 */
export function branchesOf(
  groups: readonly ReportGroup[],
  habits: readonly ReportHabit[],
  filters: ReportFilters,
): Branch[] {
  const branches = groups.flatMap((group) =>
    isBranch(group.kind) ? [{ ...group, kind: group.kind }] : [],
  );
  if (!hasFilters(filters)) return branches;
  return branches.flatMap(({ kind, key }) => {
    const lines = habits.filter((line) => line[kind] === key);
    return lines.length ? [{ kind, key, ...groupOf(lines) }] : [];
  });
}

/** Heatmap level 0 to 4 of the share of due day occurrences met, as the server's `level`. */
export function heatLevel(met: number, due: number): 0 | 1 | 2 | 3 | 4 {
  if (!due || !met) return 0;
  const share = met / due;
  if (share < 0.25) return 1;
  if (share < 0.5) return 2;
  return share < 1 ? 3 : 4;
}

/** The heatmap of the view: the stored one without filters, rebuilt from the lines' days with them. */
export function heatmapOf(
  stored: readonly ReportHeatmapDay[],
  habits: readonly ReportHabit[],
  filters: ReportFilters,
): ReportHeatmapDay[] {
  if (!hasFilters(filters)) return [...stored];
  return stored.map(({ date }) => {
    const days = habits.flatMap((line) => line.days.filter((day) => day.date === date));
    const met = days.filter((day) => day.state !== 'failed').length;
    return { date, due: days.length, met, level: heatLevel(met, days.length) };
  });
}

/** The goals of the view: the branch and goal filters narrow them; the others leave them as they are. */
export function goalsOf(goals: readonly ReportGoal[], filters: ReportFilters): ReportGoal[] {
  return goals.filter(
    (goal) =>
      (!filters.area?.length || filters.area.includes(goal.area)) &&
      (!filters.category?.length ||
        (goal.category !== null && filters.category.includes(goal.category))) &&
      (!filters.goal?.length ||
        filters.goal.includes(goal.goal) ||
        (goal.subgoal_of !== null && filters.goal.includes(goal.subgoal_of))),
  );
}

/** The distinct non-null values of a dimension over the habit lines, in their first order. */
export function valuesOf(
  habits: readonly ReportHabit[],
  key: 'area' | 'category' | 'subcategory' | 'goal' | 'label',
): string[] {
  return [...new Set(habits.flatMap((line) => (line[key] === null ? [] : [line[key]])))];
}

export interface PeriodStep {
  /** `current` for the live preview of the open period. */
  periodStart: string;
  unread: boolean;
}

/** The periods a navigator walks, oldest first, the open period last. */
export function periodSteps(
  list: readonly { period_start: string; read_at: string | null }[],
): PeriodStep[] {
  return [
    ...[...list]
      .sort((a, b) => a.period_start.localeCompare(b.period_start))
      .map((item) => ({ periodStart: item.period_start, unread: item.read_at === null })),
    { periodStart: 'current', unread: false },
  ];
}
