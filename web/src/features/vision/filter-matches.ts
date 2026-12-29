import type { FilterSheetValue } from '@mikairo/ui';
import { COLUMNS } from '@/features/vision/board-order';
import type { PlanEntry } from '@/features/vision/plan-summary';
import type { Objective } from '@/features/vision/use-vision';
import { periodOf } from '@/features/vision/vision-periods';

export type VisionFilters = FilterSheetValue;
export type VisionView = 'board' | 'plan';

/**
 * What each view starts with: the board, its three columns; the plan, what is still going. The rest
 * waits under the filter, the dropped ones too (flow 27, decision 2).
 */
export const DEFAULT_FILTERS: VisionFilters = {
  board: [...COLUMNS],
  status: ['planned', 'active'],
};

/** The filters of one view only: the plan has its quarter in the navigator. */
export const OWN_FILTERS: Record<VisionView, readonly string[]> = {
  board: ['board', 'quarter'],
  plan: ['status', 'plans'],
};

/** How many filters a person changed in a view. */
export function changedFilters(filters: VisionFilters, view: VisionView): number {
  const others = OWN_FILTERS[view === 'board' ? 'plan' : 'board'];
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

export const matchesBoard = (objective: Objective, filters: VisionFilters): boolean =>
  common(objective, filters) &&
  passes(filters, 'board', [objective.status]) &&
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
