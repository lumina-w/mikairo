import type { Checkpoint, Objective } from '@/features/vision/use-vision';
import { quarterNumber } from '@/features/vision/vision-periods';
import type { LocalDate } from '@/shared/lib/dates';

export const QUARTERS = [1, 2, 3, 4] as const;

/** Why a share of the Year view is blank. */
export type BlankShare = 'nothing' | 'toCome';

/** What a share covers: the objectives of an area, or all of them, in a quarter or in the year. */
export interface ShareTarget {
  objectives: readonly Objective[];
  /** The name of the area; every area without it. */
  area?: string | undefined;
  /** From 1 to 4; the whole year without it. */
  quarter?: number | undefined;
}

/** The objectives the year counts: in progress and achieved (flow 28, decision 4). */
export const counted = ({ status }: Pick<Objective, 'status'>) =>
  status === 'active' || status === 'achieved';

/** What an objective expects in a quarter itself, never the one of its half-year. */
export const ownIn = ({ checkpoints }: Pick<Objective, 'checkpoints'>, quarter: number) =>
  checkpoints.find((row) => row.span === 'quarter' && quarterNumber(row.period_start) === quarter);

/** The one of the half-year, told in the quarter it ends with. */
export const halfIn = ({ checkpoints }: Pick<Objective, 'checkpoints'>, quarter: number) =>
  checkpoints.find((row) => row.span === 'half_year' && quarterNumber(row.period_end) === quarter);

/** The value to compare: the final one of a closed quarter, the one of today before. */
export const valueAt = (objective: Objective, { closed_at, final_value }: Checkpoint) =>
  closed_at && final_value !== null
    ? final_value
    : (objective.current_value ?? objective.start_value ?? 0);

/**
 * How much of what an objective expects by the end of a quarter is done, from 0 to 100. With a
 * number, the way from its start, up or down; without one, done or not, its tasks, or the goal it
 * became, by the progress in `goals`.
 */
export function shareOfCheckpoint(
  objective: Objective,
  checkpoint: Checkpoint,
  goals: ReadonlyMap<string, number>,
): number {
  if (objective.status === 'achieved' || checkpoint.done || checkpoint.state === 'reached')
    return 100;
  if (checkpoint.expected_value !== null) {
    const start = objective.start_value ?? 0;
    const way = checkpoint.expected_value - start;
    const done = valueAt(objective, checkpoint) - start;
    if (way === 0) return (objective.direction === 'down' ? done <= 0 : done >= 0) ? 100 : 0;
    return Math.min(100, Math.max(0, (done / way) * 100));
  }
  if (checkpoint.goal) return goals.get(checkpoint.goal) ?? 0;
  return checkpoint.tasks_count > 0 ? (checkpoint.tasks_done / checkpoint.tasks_count) * 100 : 0;
}

export interface SharePart {
  objective: Objective;
  share: number;
  /** What it expects in the quarter; none in the share of the year. */
  checkpoint?: Checkpoint;
}

/** The objectives a share averages, each one with its own. */
export function partsOf(
  { objectives, quarter }: ShareTarget,
  goals: ReadonlyMap<string, number>,
): SharePart[] {
  return objectives.filter(counted).flatMap((objective): SharePart[] => {
    if (!quarter) return [{ objective, share: objective.progress_pct }];
    const checkpoint = ownIn(objective, quarter);
    return checkpoint
      ? [{ objective, checkpoint, share: shareOfCheckpoint(objective, checkpoint, goals) }]
      : [];
  });
}

/** The first day of a quarter of a year. */
const startOf = (year: number, quarter: number) =>
  `${year}-${String(quarter * 3 - 2).padStart(2, '0')}-01`;

/** The average of a share, or why it is blank: a quarter counts from its first day. */
export function averageShare(
  target: ShareTarget,
  year: number,
  today: LocalDate,
  goals: ReadonlyMap<string, number>,
): BlankShare | number {
  if (target.quarter && today < startOf(year, target.quarter)) return 'toCome';
  const parts = partsOf(target, goals);
  if (parts.length === 0) return 'nothing';
  return parts.reduce((sum, { share }) => sum + share, 0) / parts.length;
}
