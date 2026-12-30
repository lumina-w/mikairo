import type { FilterSheetValue } from '@mikairo/ui';
import { COLUMNS } from '@/features/vision/board-order';
import type { PlanEntry } from '@/features/vision/plan-summary';
import type { Objective } from '@/features/vision/use-vision';
import { periodOf } from '@/features/vision/vision-periods';

export type VisionFilters = FilterSheetValue;
export type VisionView = 'board' | 'plan' | 'year';
const VIEWS: readonly VisionView[] = ['board', 'year', 'plan'];
export const isVisionView = (value: string | null): value is VisionView =>
  VIEWS.some((view) => view === value);

/**
 * What each view starts with: the board and the year, the three columns; the plan, what is still going. The rest
 * waits under the filter, the dropped ones too (flow 27, decision 2).
 */
export const DEFAULT_FILTERS: VisionFilters = {
  board: [...COLUMNS],
  status: ['planned', 'active'],
};

/** The filters not every view has: the plan has its quarter in the navigator. */
const OWN_FILTERS: Record<VisionView, readonly string[]> = {
  board: ['board', 'quarter', 'pace', 'attention'],
  plan: ['status', 'plans'],
  year: ['board'],
};

/** The filters of the other views that this one does not have. */
export const otherFilters = (view: VisionView): string[] =>
  [...new Set(Object.values(OWN_FILTERS).flat())].filter((id) => !OWN_FILTERS[view].includes(id));

/** The parts of the summary of the year and the board each one opens (flow 28, step 2). */
export const SUMMARY_PARTS = ['on_pace', 'behind', 'planned', 'achieved'] as const;
export const SUMMARY_FILTERS: Record<(typeof SUMMARY_PARTS)[number], VisionFilters> = {
  on_pace: { board: ['active'], pace: ['on_pace'] },
  behind: { board: ['active'], pace: ['behind'] },
  planned: { board: ['planned'] },
  achieved: { board: ['achieved'] },
};

/** The part of the summary the board shows now, when its filters are exactly those of one. */
export function summaryPartOf(filters: VisionFilters) {
  const written = (value: VisionFilters) =>
    JSON.stringify(
      Object.entries({ ...DEFAULT_FILTERS, ...value })
        .filter(([, values]) => values.length > 0)
        .sort(([a], [b]) => a.localeCompare(b)),
    );
  return SUMMARY_PARTS.find((part) => written(SUMMARY_FILTERS[part]) === written(filters));
}

/** How many filters a person changed in a view. */
export function changedFilters(filters: VisionFilters, view: VisionView): number {
  const others = otherFilters(view);
  return Object.entries(filters)
    .filter(([id]) => !others.includes(id))
    .reduce((sum, [id, values]) => {
      const start = DEFAULT_FILTERS[id] ?? [];
      const same = values.length === start.length && values.every((value) => start.includes(value));
      return same
        ? sum
        : sum + Math.max(1, values.filter((value) => !start.includes(value)).length);
    }, 0);
}

const passes = (filters: VisionFilters, id: string, values: readonly string[]) => {
  const chosen = filters[id] ?? [];
  return chosen.length === 0 || values.some((value) => chosen.includes(value));
};

const common = (objective: Pick<Objective, 'area' | 'type'>, filters: VisionFilters): boolean =>
  passes(filters, 'area', [objective.area]) && passes(filters, 'type', [objective.type]);

export const matchesYear = (objective: Objective, filters: VisionFilters): boolean =>
  common(objective, filters) && passes(filters, 'board', [objective.status]);

/** `attention` holds the objectives that need a decision, which only the overview knows. */
export const matchesBoard = (
  objective: Objective,
  filters: VisionFilters,
  attention: ReadonlySet<string>,
): boolean =>
  matchesYear(objective, filters) &&
  // One in progress without a pace is not behind, so it goes with the ones on pace, as the API counts.
  passes(
    filters,
    'pace',
    objective.status === 'active' ? [objective.pace === 'behind' ? 'behind' : 'on_pace'] : [],
  ) &&
  passes(filters, 'attention', attention.has(objective.id) ? ['pending'] : []) &&
  passes(
    filters,
    'quarter',
    objective.checkpoints
      .filter(({ span }) => span === 'quarter')
      .map((checkpoint) => periodOf(checkpoint)?.key ?? ''),
  );

export const matchesPlan = (entry: PlanEntry, filters: VisionFilters): boolean =>
  common(entry.objective, filters) &&
  passes(filters, 'status', [entry.objective.status]) &&
  passes(filters, 'plans', [
    ...(entry.checkpoints.some(({ tasks }) => tasks.total > 0) ? ['tasks'] : []),
    ...(entry.checkpoints.some((line) => line.routine_lists > 0) ? ['routine'] : []),
    ...(entry.savings ? ['savings'] : []),
  ]);
