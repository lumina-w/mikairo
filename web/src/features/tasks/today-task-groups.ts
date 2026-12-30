import type { AreaName } from '@/features/categories/use-area-name';
import type { TodayTask } from '@/features/tasks/task-ticks';
import { visionAreaPath } from '@/features/vision/vision-area-path';
import type { LocalDate } from '@/shared/lib/dates';

/** The tasks of Today of one goal or one objective. */
export interface TodayTaskOwner {
  key: string;
  title: string;
  /** Where its list is. */
  to: string;
  tasks: TodayTask[];
}

/** The tasks of Today of one life area. */
export interface TodayTaskArea {
  key: string;
  /** The name of the area, when the tree is known. */
  name: string | undefined;
  /** Everything of the area: its objectives, or its goals when only goals have tasks. */
  to: string;
  done: number;
  total: number;
  owners: TodayTaskOwner[];
}

interface Row {
  task: TodayTask;
  /** Nothing for a task with no date. */
  due: LocalDate | undefined;
}

/**
 * How many tasks are done. A task with no date asks for nothing today, so it counts only when
 * there is nothing else.
 */
export function countTasks(dated: readonly TodayTask[], undated: readonly TodayTask[]) {
  const counted = dated.length > 0 ? dated : undated;
  return { done: counted.filter((task) => task.done_at).length, total: counted.length };
}

/** The plan of the goal or the checkpoint; the objective when several of its checkpoints have tasks. */
export function taskListPath(tasks: readonly TodayTask[]): string {
  const [first] = tasks;
  if (first?.goal) return `/goals/${first.goal}?tab=plan`;
  const objective = `/vision/objectives/${first?.objective ?? ''}`;
  return tasks.every((task) => task.checkpoint === first?.checkpoint)
    ? `${objective}/checkpoints/${first?.checkpoint ?? ''}`
    : objective;
}

/** The rows by a key of their task, in the order they come. */
function split(rows: readonly Row[], keyOf: (task: TodayTask) => string): [string, Row[]][] {
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const key = keyOf(row.task);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return [...groups];
}

/**
 * The tasks of Today by area and, inside, by objective or goal. What holds a late task goes first
 * and what holds only tasks with no date goes last, then by name; the latest task goes first and
 * the undated last. The order looks at the day of a task and never at whether it is done, so a
 * tick moves nothing.
 */
export function groupTodayTasks(
  tasks: readonly TodayTask[],
  undated: readonly TodayTask[],
  { today, areaName, locale }: { today: LocalDate; areaName: AreaName; locale: string },
): TodayTaskArea[] {
  const { compare } = new Intl.Collator(locale);
  const rows: Row[] = [
    // The contract lets a task of the day have no date: it counts as due today.
    ...tasks.map((task) => ({ task, due: task.due_date ?? today })),
    ...undated.map((task) => ({ task, due: undefined })),
  ].sort(
    (a, b) =>
      (a.due ?? '9999').localeCompare(b.due ?? '9999') || compare(a.task.title, b.task.title),
  );
  // Rows come sorted, so the first one of a group places it: late, with a date, without one.
  const rank = ([first]: readonly Row[]) =>
    first?.due === undefined ? 2 : first.due < today ? 0 : 1;
  const inOrder = <Group extends { name: string | undefined; rows: Row[] }>(groups: Group[]) =>
    groups.sort((a, b) => rank(a.rows) - rank(b.rows) || compare(a.name ?? '', b.name ?? ''));

  return inOrder(
    split(rows, (task) => task.area).map(([key, group]) => ({
      key,
      name: areaName(key),
      rows: group,
    })),
  ).map(({ key, name, rows: ofArea }) => ({
    key,
    name,
    to: ofArea.every((row) => row.task.goal) ? `/goals?area=${key}` : visionAreaPath(key),
    ...countTasks(
      ofArea.filter((row) => row.due !== undefined).map((row) => row.task),
      ofArea.filter((row) => row.due === undefined).map((row) => row.task),
    ),
    owners: inOrder(
      split(ofArea, (task) => task.goal ?? task.objective ?? task.checkpoint ?? 'other').map(
        ([owner, group]) => ({ key: owner, name: group[0]?.task.owner_title, rows: group }),
      ),
    ).map(({ key: owner, name: title = '', rows: ofOwner }) => {
      const list = ofOwner.map((row) => row.task);
      return { key: owner, title, to: taskListPath(list), tasks: list };
    }),
  }));
}
