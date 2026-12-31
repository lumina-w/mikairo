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
/** Without a status chosen, the dropped ones wait under the filter (flow 27, decision 2). */
const ON_BOARD: readonly string[] = COLUMNS;
/** Without a status chosen, the plan shows what is still going. */
const ON_PLAN: readonly string[] = ['planned', 'active'];

/** The value of "pace" for the objectives that need a decision. */
export const PENDING = 'pending';

/** The quick filters over the board; one at a time, apart from those of the window. */
export const QUICK_PARTS = ['on_pace', 'behind', PENDING, 'dropped'] as const;
export type QuickPart = (typeof QUICK_PARTS)[number];

/** The filters of the board with this quick one, or with none. */
export const withQuick = (filters: VisionFilters, part?: QuickPart): VisionFilters => ({
  ...filters,
  board: part === 'dropped' ? ['dropped'] : [],
  pace: part && part !== 'dropped' ? [part] : [],
});

export const isQuick = (filters: VisionFilters, part: QuickPart): boolean =>
  Boolean(filters[part === 'dropped' ? 'board' : 'pace']?.includes(part));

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
export const matchesBoard = (
  objective: Objective,
  filters: VisionFilters,
  attention: ReadonlySet<string>,
): boolean =>
  common(objective, filters) &&
  passesStatus(filters.board, ON_BOARD, objective.status) &&
  // One in progress without a pace is not behind: it goes with the ones on pace, as the API counts.
  passes(filters, 'pace', [
    ...(objective.status === 'active' ? [objective.pace === 'behind' ? 'behind' : 'on_pace'] : []),
    ...(attention.has(objective.id) ? [PENDING] : []),
  ]) &&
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
