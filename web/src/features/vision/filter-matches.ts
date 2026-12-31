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

/** A view starts with nothing chosen: each one says what it shows then. */
export const DEFAULT_FILTERS: VisionFilters = {};
/** With nothing chosen, the dropped ones wait under the filter (flow 27, decision 2). */
const ON_BOARD: readonly string[] = COLUMNS;
/** Without a status chosen, the plan shows what is still going. */
const ON_PLAN: readonly string[] = ['planned', 'active'];

/** The value of "pace" for the objectives that need a decision. */
export const PENDING = 'pending';

/** How an objective is going, the values of "pace", only on the board. */
export const PACE_PARTS = ['on_pace', 'behind', PENDING, 'dropped'] as const;
export type PacePart = (typeof PACE_PARTS)[number];

const passes = (filters: VisionFilters, id: string, values: readonly string[]) => {
  const chosen = filters[id] ?? [];
  return chosen.length === 0 || values.some((value) => chosen.includes(value));
};

const passesStatus = (
  chosen: readonly string[] | undefined,
  start: readonly string[],
  status: Objective['status'],
) => (chosen?.length ? chosen : start).includes(status);

const common = (objective: Pick<Objective, 'area' | 'type'>, filters: VisionFilters): boolean =>
  passes(filters, 'area', [objective.area]) && passes(filters, 'type', [objective.type]);

export const matchesYear = (objective: Objective, filters: VisionFilters): boolean =>
  common(objective, filters) && passesStatus(filters.year, ON_BOARD, objective.status);

/** `attention` holds the objectives that need a decision, which only the overview knows. */
function paceParts(objective: Objective, attention: ReadonlySet<string>): PacePart[] {
  if (objective.status === 'dropped') return ['dropped'];
  return [
    // One in progress without a pace is not behind: it goes with the ones on pace, as the API counts.
    ...(objective.status === 'active'
      ? [objective.pace === 'behind' ? ('behind' as const) : ('on_pace' as const)]
      : []),
    ...(attention.has(objective.id) ? ([PENDING] as const) : []),
  ];
}

export const matchesBoard = (
  objective: Objective,
  filters: VisionFilters,
  attention: ReadonlySet<string>,
): boolean =>
  common(objective, filters) &&
  (filters.pace?.length
    ? passes(filters, 'pace', paceParts(objective, attention))
    : ON_BOARD.includes(objective.status)) &&
  passes(
    filters,
    'quarter',
    objective.checkpoints
      .filter(({ span }) => span === 'quarter')
      .map((checkpoint) => periodOf(checkpoint)?.key ?? ''),
  );

export const matchesPlan = (entry: PlanEntry, filters: VisionFilters): boolean =>
  common(entry.objective, filters) &&
  passesStatus(filters.status, ON_PLAN, entry.objective.status) &&
  passes(filters, 'plans', [
    ...(entry.checkpoints.some(({ tasks }) => tasks.total > 0) ? ['tasks'] : []),
    ...(entry.checkpoints.some((line) => line.routine_lists > 0) ? ['routine'] : []),
    ...(entry.savings ? ['savings'] : []),
  ]);
