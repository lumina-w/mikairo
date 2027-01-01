import { heatmapLevel, type HeatmapDay } from '@mikairo/ui';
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
type ReportListItem = S['ReportListItem'];

/** The parts of a report, one on screen at a time (`?section=`). */
export const REPORT_SECTIONS = ['summary', 'habits', 'areas', 'time'] as const;
export type ReportSection = (typeof REPORT_SECTIONS)[number];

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

/** Heatmap level 0 to 4 of the share of due day occurrences met, as the server's `level` (R3). */
export function heatLevel(met: number, due: number): HeatmapDay['level'] {
  return heatmapLevel(due ? met / due : null);
}

/**
 * The heatmap of the view: the stored days without filters, rebuilt from the lines' days with them.
 * The level is always worked out here: a stored report keeps the one of the rule it was built with.
 */
export function heatmapOf(
  stored: readonly ReportHeatmapDay[],
  habits: readonly ReportHabit[],
  filters: ReportFilters,
): ReportHeatmapDay[] {
  if (!hasFilters(filters))
    return stored.map((day) => ({ ...day, level: heatLevel(day.met, day.due) }));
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

const GOAL_ORDER: Record<ReportGoal['horizon'], number> = { quarterly: 0, monthly: 1, weekly: 2 };

/** The goals that end last first; those that end together, from the longest to the shortest. */
export function goalsNewestFirst(goals: readonly ReportGoal[]): ReportGoal[] {
  return [...goals].sort(
    (a, b) =>
      b.period_end.localeCompare(a.period_end) ||
      GOAL_ORDER[a.horizon] - GOAL_ORDER[b.horizon] ||
      a.title.localeCompare(b.title),
  );
}

/** The distinct non-null values of a dimension over the habit lines, in their first order. */
export function valuesOf(
  habits: readonly ReportHabit[],
  key: 'area' | 'category' | 'subcategory' | 'goal' | 'label',
): string[] {
  return [...new Set(habits.flatMap((line) => (line[key] === null ? [] : [line[key]])))];
}

const VALUE_KEYS = ['area', 'category', 'subcategory', 'goal', 'label'] as const;
type ValueKey = (typeof VALUE_KEYS)[number];

/**
 * What each filter offers over the habit lines: the categories are those of the chosen areas and
 * the subcategories those of the chosen categories, so neither is offered before its parent.
 */
export function offeredValues(
  habits: readonly ReportHabit[],
  filters: ReportFilters,
): Record<ValueKey, string[]> {
  const under = (parent: 'area' | 'category', key: ValueKey) =>
    valuesOf(
      habits.filter((line) => filters[parent]?.includes(line[parent])),
      key,
    );
  return {
    area: valuesOf(habits, 'area'),
    category: under('area', 'category'),
    subcategory: under('category', 'subcategory'),
    goal: valuesOf(habits, 'goal'),
    label: valuesOf(habits, 'label'),
  };
}

/** The filters without the values the report does not offer, such as a goal of another period. */
export function offeredFilters(
  habits: readonly ReportHabit[],
  filters: ReportFilters,
): ReportFilters {
  // From the area down: a category left out takes its subcategories with it.
  return VALUE_KEYS.reduce<ReportFilters>((kept, key) => {
    if (!kept[key]) return kept;
    const offered = offeredValues(habits, kept)[key];
    return { ...kept, [key]: kept[key].filter((value) => offered.includes(value)) };
  }, filters);
}

export interface HabitArea {
  area: string;
  habits: ReportHabit[];
  categories: { category: string; habits: ReportHabit[] }[];
}

/** The habit lines by area and category, in the server's tree order. */
export function habitAreas(
  groups: readonly ReportGroup[],
  habits: readonly ReportHabit[],
): HabitArea[] {
  const inOrder = (kind: 'area' | 'category', lines: readonly ReportHabit[]) => {
    const order = groups.flatMap((group) => (group.kind === kind ? [group.key] : []));
    const place = (key: string) => (order.includes(key) ? order.indexOf(key) : order.length);
    return valuesOf(lines, kind).sort((a, b) => place(a) - place(b));
  };
  return inOrder('area', habits).map((area) => {
    const lines = habits.filter((line) => line.area === area);
    return {
      area,
      habits: lines,
      categories: inOrder('category', lines).map((category) => ({
        category,
        habits: lines.filter((line) => line.category === category),
      })),
    };
  });
}

/** The branches in one list per area, each area followed by its categories and subcategories. */
export function branchesByArea(branches: readonly Branch[]): Branch[][] {
  return branches.reduce<Branch[][]>((areas, branch) => {
    const last = areas.at(-1);
    if (branch.kind === 'area' || !last) areas.push([branch]);
    else last.push(branch);
    return areas;
  }, []);
}

/** The closed reports up to `last` that evaluated something, oldest first, at most `limit`. */
export function closedUpTo(
  reports: readonly ReportListItem[],
  last: string | null,
  limit: number,
): { start: string; compliance: number }[] {
  return reports
    .flatMap(({ period_start: start, summary }) =>
      summary.compliance_pct !== null && (last === null || start <= last)
        ? [{ start, compliance: summary.compliance_pct }]
        : [],
    )
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(-limit);
}

/** The stored report before a closed one; none for the open period, which is not compared (flow 17). */
export function reportBefore(
  report: { in_progress: boolean; period_start: string },
  reports: readonly { period_start: string }[],
): string | undefined {
  // The days ahead of an open period count as not met, so it would always look worse.
  if (report.in_progress) return undefined;
  return reports
    .map(({ period_start: start }) => start)
    .filter((start) => start < report.period_start)
    .sort()
    .at(-1);
}

/** The change between two percentages in the whole points the person reads. */
export function pointsBetween(before: number, after: number): number {
  return Math.round(after) - Math.round(before);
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
