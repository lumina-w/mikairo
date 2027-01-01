import { requiredFor, type ReportHabit } from '@/features/reports/r29-group';
import type { ReportSection } from '@/features/reports/report-view';
import type { components } from '@/shared/api/schema.gen';

type ReportHorizon = components['schemas']['ReportHorizon'];

/** How each part of a report can be organized; the first value is how it starts. */
export const ORGANIZE_OPTIONS = {
  /** What gathers the habits. */
  group: ['area', 'result', 'polarity'],
  /** The order of the habits inside each group. */
  sort: ['tree', 'compliance'],
  /** How deep the areas go. */
  areas: ['all', 'area'],
  /** Whose time shows. */
  time: ['both', 'habit', 'branch'],
} as const;

type Options = typeof ORGANIZE_OPTIONS;
export type OrganizeKey = keyof Options;
export type ReportOrganize = { [Key in OrganizeKey]: Options[Key][number] };

/** What the window organizes with each part on screen. */
export const SECTION_ORGANIZE: Record<ReportSection, readonly OrganizeKey[]> = {
  summary: [],
  habits: ['group', 'sort'],
  areas: ['areas'],
  time: ['time'],
};

/** The value when it is one of the options, or else the first one. */
function pick<Option extends string>(
  options: readonly [Option, ...Option[]],
  value: unknown,
): Option {
  return options.find((option) => option === value) ?? options[0];
}

/** The choices of every part; a missing or unknown one is the first option. */
export function organizeFrom(values: Partial<Record<OrganizeKey, unknown>>): ReportOrganize {
  return {
    group: pick(ORGANIZE_OPTIONS.group, values.group),
    sort: pick(ORGANIZE_OPTIONS.sort, values.sort),
    areas: pick(ORGANIZE_OPTIONS.areas, values.areas),
    time: pick(ORGANIZE_OPTIONS.time, values.time),
  };
}

/** The lines in the chosen order; those without a compliance go last. */
export function sortedHabits(
  habits: readonly ReportHabit[],
  sort: ReportOrganize['sort'],
): ReportHabit[] {
  if (sort === 'tree') return [...habits];
  const order = (line: ReportHabit) => line.compliance_pct ?? 101;
  return [...habits].sort((a, b) => order(a) - order(b));
}

export interface HabitGroup<Value extends string> {
  value: Value;
  habits: ReportHabit[];
}

function grouped<Value extends string>(
  habits: readonly ReportHabit[],
  values: readonly Value[],
  valueOf: (line: ReportHabit) => Value,
): HabitGroup<Value>[] {
  return values.flatMap((value) => {
    const lines = habits.filter((line) => valueOf(line) === value);
    return lines.length > 0 ? [{ value, habits: lines }] : [];
  });
}

/** The lines by result, what needs attention first; only the results with habits. */
export function habitsByResult(
  habits: readonly ReportHabit[],
): HabitGroup<ReportHabit['result']>[] {
  return grouped(
    habits,
    ['failed', 'approved', 'approved_target', 'not_evaluated'],
    (line) => line.result,
  );
}

/** The lines to build and to quit; only the types with habits. */
export function habitsByPolarity(
  habits: readonly ReportHabit[],
): HabitGroup<ReportHabit['polarity']>[] {
  return grouped(habits, ['build', 'quit'], (line) => line.polarity);
}

/**
 * The occurrences a habit needs to be approved (R3): all of them for the result of a week, 90%
 * rounded up elsewhere. The report does not say whether a monthly habit asks for some times on any
 * day, which needs them all, so `null` when that would change the number.
 */
export function neededOf(
  line: Pick<ReportHabit, 'due' | 'frequency' | 'source'>,
  horizon: ReportHorizon,
): number | null {
  if (line.source === null || line.due <= 0) return null;
  const own = line.source === 'horizon';
  if (own && horizon === 'week') return line.due;
  const needed = requiredFor(line.due);
  const unknown = own && horizon === 'month' && line.frequency === 'monthly';
  return unknown && needed !== line.due ? null : needed;
}

/** How a result reads: under the minimum is not a failure while the period runs. */
export function resultKey<Result extends ReportHabit['result']>(
  result: Result,
  open: boolean,
): Result | 'pending' {
  return open && result === 'failed' ? 'pending' : result;
}
