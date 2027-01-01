import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useAreaName } from '@/features/categories/use-area-name';
import {
  byDue,
  ownerOf,
  TASK_TIMES,
  taskAreaPath,
  taskListPath,
  timeOf,
  type TodayTaskRow,
} from '@/features/tasks/today-task-groups';
import type {
  OrganizeFilter,
  OrganizeGrouping,
  OrganizeSort,
} from '@/features/today/organize/organize';
import { useAreaFilter } from '@/features/today/organize/use-area-filter';
import type { LocalDate } from '@/shared/lib/dates';
import { areaColor } from '@/shared/lib/life-areas';

const STATUSES = ['pending', 'done'] as const;

/**
 * How the tasks of Today can be filtered, grouped and sorted; the first of each is the default: by
 * area and objective or goal, what holds a late task first and what holds only undated ones last.
 * `day` is the day on screen, which is what a late task is late for.
 */
export function useTaskOrganize(
  rows: readonly TodayTaskRow[],
  day: LocalDate,
): {
  filters: OrganizeFilter<TodayTaskRow>[];
  groupings: OrganizeGrouping<TodayTaskRow>[];
  sorts: OrganizeSort<TodayTaskRow>[];
} {
  const { t } = useTranslation(['tasks', 'today']);
  const areaName = useAreaName();
  const area = useAreaFilter<TodayTaskRow>(({ task }) => task.area);
  const orderOf = (row: TodayTaskRow) => TASK_TIMES.indexOf(timeOf(row, day));
  // The links look at every task, so a filter does not change where a heading leads.
  const all = rows.map(({ task }) => task);
  const areaLevel = ({ task }: TodayTaskRow) => ({
    key: task.area,
    label: areaName(task.area) ?? '',
    color: areaColor[task.area],
    link: (
      <Link
        to={taskAreaPath(
          task.area,
          all.filter((other) => other.area === task.area),
        )}
      />
    ),
  });
  const ownerLevel = ({ task }: TodayTaskRow) => ({
    key: ownerOf(task),
    label: task.owner_title,
    link: <Link to={taskListPath(all.filter((other) => ownerOf(other) === ownerOf(task)))} />,
  });
  return {
    filters: [
      area,
      {
        id: 'time',
        label: t('organize.time'),
        allLabel: t('organize.allTimes'),
        countLabel: (count) => t('organize.times', { count }),
        options: TASK_TIMES.map((value) => ({ value, label: t(`organize.${value}`) })),
        valueOf: (row) => timeOf(row, day),
      },
      {
        id: 'status',
        label: t('today:filters.status'),
        allLabel: t('today:organize.all'),
        countLabel: (count) => t('today:filters.statuses', { count }),
        options: STATUSES.map((value) => ({ value, label: t(`organize.${value}`) })),
        valueOf: ({ task }) => (task.done_at ? 'done' : 'pending'),
      },
    ],
    groupings: [
      {
        value: 'area',
        label: t('organize.areaOwner'),
        groupOf: (row) => ({ levels: [areaLevel(row), ownerLevel(row)], order: orderOf(row) }),
      },
      {
        value: 'owner',
        label: t('organize.owner'),
        groupOf: (row) => ({ levels: [ownerLevel(row)], order: orderOf(row) }),
      },
      {
        value: 'time',
        label: t('organize.time'),
        groupOf: (row) => {
          const time = timeOf(row, day);
          return { levels: [{ key: time, label: t(`organize.${time}`) }], order: orderOf(row) };
        },
      },
      { value: 'none', label: t('today:organize.none') },
    ],
    sorts: [
      { value: 'date', label: t('organize.time'), compare: byDue },
      { value: 'name', label: t('today:organize.name') },
    ],
  };
}
