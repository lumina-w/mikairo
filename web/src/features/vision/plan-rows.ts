import { goalsOfQuarter, startsWithin } from '@/features/goals/quarter-goals';
import type { Goal } from '@/features/goals/use-goals';
import { PRIORITIES } from '@/features/vision/objective-draft';
import { needsLook, type PlanEntry } from '@/features/vision/plan-summary';
import type { Checkpoint, Objective } from '@/features/vision/use-vision';
import { periodOf } from '@/features/vision/vision-periods';

export type PlanLine = PlanEntry['checkpoints'][number];

/** An objective of the year in the list of a quarter: what it has there, or that it has nothing. */
export interface PlanRow {
  entry: PlanEntry;
  /** The whole objective, once the vision of the year is read. */
  objective: Objective | undefined;
  /** Its objective of the quarter; none when it has nothing of its own there. */
  line: PlanLine | undefined;
  /** Those of the months of the quarter, in order. */
  months: readonly PlanLine[];
  /** The one of the half-year the quarter is in. */
  half: PlanLine | undefined;
  /** Whether its tasks are late or its savings behind. */
  late: boolean;
}

/** What needs a look first, then by priority and by deadline (flow 26, decision 8). */
const byUrgency = (a: PlanRow, b: PlanRow) =>
  Number(!a.line) - Number(!b.line) ||
  Number(b.late) - Number(a.late) ||
  PRIORITIES.indexOf(a.entry.objective.priority) - PRIORITIES.indexOf(b.entry.objective.priority) ||
  a.entry.objective.deadline.localeCompare(b.entry.objective.deadline);

/**
 * The rows of the list of a quarter: late ones first and, last, the objectives with nothing in it.
 * One that became a main objective shows only above, so it is left out.
 */
export function planRows(
  entries: readonly PlanEntry[],
  objectives: readonly Objective[],
  above: ReadonlySet<string>,
): PlanRow[] {
  return entries
    .flatMap((entry): PlanRow[] => {
      const line = entry.checkpoints.find(({ checkpoint }) => checkpoint.span === 'quarter');
      if (line?.goal && above.has(line.goal.id)) return [];
      return [
        {
          entry,
          objective: objectives.find(({ id }) => id === entry.objective.id),
          line,
          months: entry.checkpoints
            .filter(({ checkpoint }) => checkpoint.span === 'month')
            .sort((a, b) => a.checkpoint.period_start.localeCompare(b.checkpoint.period_start)),
          half: entry.checkpoints.find(({ checkpoint }) => checkpoint.span === 'half_year'),
          late: needsLook(entry),
        },
      ];
    })
    .sort(byUrgency);
}

/** The whole checkpoint of a line, with its habits and the day it opens. */
export const checkpointOf = (
  objective: Objective | undefined,
  { checkpoint }: PlanLine,
): Checkpoint | undefined => objective?.checkpoints.find(({ id }) => id === checkpoint.id);

/** The rows by life area, in the order of the areas; one the tree does not have goes last. */
export function byArea(
  rows: readonly PlanRow[],
  areas: readonly string[],
): { area: string; rows: PlanRow[] }[] {
  const keys = [...new Set([...areas, ...rows.map(({ entry }) => entry.objective.area)])];
  return keys
    .map((area) => ({ area, rows: rows.filter(({ entry }) => entry.objective.area === area) }))
    .filter(({ rows: inside }) => inside.length > 0);
}

/** The page of the tasks of a line: those of its goal once it is a main objective. */
export const planLinePage = ({ entry }: PlanRow, { checkpoint, goal }: PlanLine) =>
  goal
    ? `/goals/${goal.id}`
    : `/vision/objectives/${entry.objective.id}/checkpoints/${checkpoint.id}`;

/** The goals of the months and weeks of a line; of a month, only those that start in it. */
export function goalsOfLine(
  goals: readonly Goal[],
  { entry, line: quarter }: PlanRow,
  line: PlanLine,
): Goal[] {
  const period = periodOf(line.checkpoint);
  if (!period) return [];
  const stage = goalsOfQuarter(goals, {
    goal: quarter?.goal?.id,
    checkpoint: quarter?.checkpoint.id,
    objective: entry.objective.id,
    from: period.start,
    to: period.end,
  });
  return line.checkpoint.span === 'month'
    ? stage.filter((goal) => startsWithin(goal, period.start, period.end))
    : stage;
}
