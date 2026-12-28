import type { FilterSheetValue } from '@mikairo/ui';
import type { PlanEntry } from '@/features/vision/plan-summary';
import type { Objective } from '@/features/vision/use-vision';
import { periodOf } from '@/features/vision/vision-periods';

export type VisionFilters = FilterSheetValue;
export type VisionView = 'board' | 'plan';

/** Both views start with what is still going; the rest waits under the filter. */
export const DEFAULT_FILTERS: VisionFilters = { status: ['planned', 'active'] };

const passes = (filters: VisionFilters, id: string, values: readonly string[]) => {
  const chosen = filters[id] ?? [];
  return chosen.length === 0 || values.some((value) => chosen.includes(value));
};

const common = (
  objective: Pick<Objective, 'area' | 'status' | 'type'>,
  filters: VisionFilters,
): boolean =>
  passes(filters, 'status', [objective.status]) &&
  passes(filters, 'area', [objective.area]) &&
  passes(filters, 'type', [objective.type]);

export const matchesBoard = (objective: Objective, filters: VisionFilters): boolean =>
  common(objective, filters) &&
  passes(
    filters,
    'quarter',
    objective.checkpoints
      .filter(({ span }) => span === 'quarter')
      .map((checkpoint) => periodOf(checkpoint)?.key ?? ''),
  );

export const matchesPlan = (entry: PlanEntry, filters: VisionFilters): boolean =>
  common(entry.objective, filters) &&
  passes(filters, 'plans', [
    ...(entry.checkpoints.some(({ tasks }) => tasks.total > 0) ? ['tasks'] : []),
    ...(entry.checkpoints.some((line) => line.routine_lists > 0) ? ['routine'] : []),
    ...(entry.savings ? ['savings'] : []),
  ]);
