import { shareOf } from '@/features/vision/vision-periods';
import type { components } from '@/shared/api/schema.gen';
import { addDaysLocal, type LocalDate } from '@/shared/lib/dates';

type Objective = components['schemas']['Objective'];
type Paced = Pick<
  Objective,
  'deadline' | 'first_day' | 'progress_pct' | 'started_on' | 'status' | 'type'
>;

/** Points under the pace that make something behind (flow 28, decision 7). */
const BEHIND_MARGIN = 10;

const round = (value: number) => Math.round(value * 100) / 100;

export const paceBetween = (progress: number, expected: number) =>
  expected - progress > BEHIND_MARGIN ? ('behind' as const) : ('on_pace' as const);

/**
 * The pace of an objective as the API works it out: the days gone since it started. An achievement
 * without tasks has nothing to compare, so it expects nothing and is never behind.
 */
export function paceOf(
  objective: Paced,
  hasTasks: boolean,
  today: LocalDate,
): Pick<Objective, 'expected_pct' | 'pace'> {
  const { status } = objective;
  if (status === 'achieved') return { expected_pct: 100, pace: null };
  if (status === 'planned' || (objective.type === 'achievement' && !hasTasks))
    return { expected_pct: 0, pace: null };
  const first = objective.started_on ?? objective.first_day;
  const expected = round(shareOf(first, objective.deadline, addDaysLocal(today, -1)) * 100);
  return {
    expected_pct: expected,
    pace: status === 'active' ? paceBetween(objective.progress_pct, expected) : null,
  };
}

/**
 * Whether an objective can be achieved, as the API works it out (flow 27, decision 3): its value is
 * at the target or all its tasks are done; null when only the person can tell.
 */
export function metOf(
  {
    current_value: value,
    target,
    direction,
  }: Pick<Objective, 'current_value' | 'direction' | 'target'>,
  tasks: { all: number; done: number },
): boolean | null {
  if (target !== null) {
    if (value === null) return false;
    return direction === 'down' ? value <= target : value >= target;
  }
  return tasks.all === 0 ? null : tasks.done === tasks.all;
}

/** The ones a year counts: in progress and achieved (flow 28, decision 4). */
const started = <T extends Pick<Objective, 'status'>>(objectives: readonly T[]) =>
  objectives.filter(({ status }) => status === 'active' || status === 'achieved');

const average = (values: readonly number[]) =>
  round(values.reduce((sum, value) => sum + value, 0) / values.length);

/** The progress of a year; 0 when nothing has started. */
export function yearProgress(
  objectives: readonly Pick<Objective, 'progress_pct' | 'status'>[],
): number {
  const counted = started(objectives);
  return counted.length ? average(counted.map((item) => item.progress_pct)) : 0;
}

/** The pace of a year, or `null` when nothing has started. */
export function yearExpected(
  objectives: readonly Pick<Objective, 'expected_pct' | 'status'>[],
): number | null {
  const counted = started(objectives);
  return counted.length ? average(counted.map((item) => item.expected_pct)) : null;
}
