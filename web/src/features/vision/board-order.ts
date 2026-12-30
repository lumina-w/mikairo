import type { Objective } from '@/features/vision/use-vision';
import type { components } from '@/shared/api/schema.gen';

export type BoardStatus = components['schemas']['ObjectiveMove']['status'];
/** The columns of the board, in their order (flow 27, decision 1). */
export const COLUMNS: readonly BoardStatus[] = ['planned', 'active', 'achieved'];

export const byOrder = (a: Pick<Objective, 'sort_order'>, b: Pick<Objective, 'sort_order'>) =>
  a.sort_order - b.sort_order;

/** The objectives with one in another place of its column or of another one, as the API leaves them. */
export function placeObjective(
  objectives: readonly Objective[],
  id: string,
  status: BoardStatus,
  before: string | null | undefined,
): Objective[] {
  const moved = objectives.find((item) => item.id === id);
  if (!moved) return [...objectives];
  const column = objectives
    .filter((item) => item.status === status && item.id !== id)
    .sort(byOrder);
  const at = before ? column.findIndex((item) => item.id === before) : -1;
  column.splice(at < 0 ? column.length : at, 0, {
    ...moved,
    status,
    ...(status === 'planned' ? { expected_pct: 0, started_on: null } : {}),
    // The server gives the pace of its new column.
    ...(status === moved.status ? {} : { pace: null }),
  });
  const placed = new Map(column.map((item, index) => [item.id, { ...item, sort_order: index }]));
  return objectives.map((item) => placed.get(item.id) ?? item);
}
