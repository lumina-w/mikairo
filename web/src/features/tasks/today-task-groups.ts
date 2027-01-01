import type { TodayTask } from '@/features/tasks/task-ticks';
import { visionAreaPath } from '@/features/vision/vision-area-path';
import type { LocalDate } from '@/shared/lib/dates';

/** A task of Today with the day it counts for. */
export interface TodayTaskRow {
  task: TodayTask;
  /** Nothing for a task with no date. */
  due: LocalDate | undefined;
}

/** When a task is for, in the order its groups go. */
export const TASK_TIMES = ['late', 'day', 'undated'] as const;
export type TaskTime = (typeof TASK_TIMES)[number];

/**
 * When a task is for, seen from `day`, the day on screen: a task of a past day is of that day, not
 * late. It never looks at whether it is done, so a tick moves nothing.
 */
export const timeOf = ({ due }: TodayTaskRow, day: LocalDate): TaskTime =>
  due === undefined ? 'undated' : due < day ? 'late' : 'day';

export const taskRows = (
  tasks: readonly TodayTask[],
  undated: readonly TodayTask[],
  day: LocalDate,
): TodayTaskRow[] => [
  // The contract lets a task of the day have no date: it counts as due that day.
  ...tasks.map((task) => ({ task, due: task.due_date ?? day })),
  ...undated.map((task) => ({ task, due: undefined })),
];

/** The latest task first and the undated last. */
export const byDue = (a: TodayTaskRow, b: TodayTaskRow) =>
  (a.due ?? '9999').localeCompare(b.due ?? '9999');

/**
 * How many tasks are done. A task with no date asks for nothing today, so it counts only when
 * there is nothing else.
 */
export function countTasks(rows: readonly TodayTaskRow[]) {
  const dated = rows.filter((row) => row.due !== undefined);
  const counted = dated.length > 0 ? dated : rows;
  return { done: counted.filter(({ task }) => task.done_at).length, total: counted.length };
}

/** What a task belongs to: its goal or its objective. */
export const ownerOf = (task: TodayTask) =>
  task.goal ?? task.objective ?? task.checkpoint ?? 'other';

/** The plan of the goal or the checkpoint; the objective when several of its checkpoints have tasks. */
export function taskListPath(tasks: readonly TodayTask[]): string {
  const [first] = tasks;
  if (first?.goal) return `/goals/${first.goal}?tab=plan`;
  const objective = `/vision/objectives/${first?.objective ?? ''}`;
  return tasks.every((task) => task.checkpoint === first?.checkpoint)
    ? `${objective}/checkpoints/${first?.checkpoint ?? ''}`
    : objective;
}

/** Everything of an area: its objectives, or its goals when only goals have tasks. */
export const taskAreaPath = (area: string, tasks: readonly TodayTask[]) =>
  tasks.every((task) => task.goal) ? `/goals?area=${area}` : visionAreaPath(area);
