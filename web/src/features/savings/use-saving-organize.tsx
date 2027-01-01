import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useAreaName } from '@/features/categories/use-area-name';
import { byDueOn, isUpToDate } from '@/features/savings/today-saving-groups';
import type { TodaySaving } from '@/features/savings/use-savings';
import {
  type OrganizeFilter,
  type OrganizeGrouping,
  type OrganizeSort,
  sortItems,
} from '@/features/today/organize/organize';
import { useAreaFilter } from '@/features/today/organize/use-area-filter';
import { visionAreaPath } from '@/features/vision/vision-area-path';
import type { LocalDate } from '@/shared/lib/dates';
import { areaColor } from '@/shared/lib/life-areas';

const STATUSES = ['toContribute', 'upToDate'] as const;

/** How much of its total a plan has, from 0 to 1. */
const shareOf = ({ saved, total }: TodaySaving) => (total > 0 ? Math.min(saved / total, 1) : 0);

/**
 * How the savings plans of Today can be filtered, grouped and sorted; the first of each is the
 * default: by area and objective, each group in the place of its plan with the nearest date.
 */
export function useSavingOrganize(
  savings: readonly TodaySaving[],
  today: LocalDate,
): {
  filters: OrganizeFilter<TodaySaving>[];
  groupings: OrganizeGrouping<TodaySaving>[];
  sorts: OrganizeSort<TodaySaving>[];
} {
  const { t, i18n } = useTranslation(['savings', 'today']);
  const areaName = useAreaName();
  const area = useAreaFilter<TodaySaving>((line) => line.area);
  const date: OrganizeSort<TodaySaving> = {
    value: 'date',
    label: t('organize.date'),
    compare: byDueOn,
  };
  const places = new Map(
    sortItems(savings, date, (line) => line.name, i18n.language).map((line, place) => [
      line.plan,
      place,
    ]),
  );
  const orderOf = (line: TodaySaving) => places.get(line.plan) ?? places.size;
  const statusOf = (line: TodaySaving) => (isUpToDate(line, today) ? 'upToDate' : 'toContribute');
  const objectiveLevel = (line: TodaySaving) => ({
    key: line.objective,
    label: line.objective_title,
    link: <Link to={`/vision/objectives/${line.objective}`} />,
  });
  return {
    filters: [
      area,
      {
        id: 'status',
        label: t('today:filters.status'),
        allLabel: t('today:organize.all'),
        countLabel: (count) => t('today:filters.statuses', { count }),
        options: STATUSES.map((value) => ({ value, label: t(`organize.${value}`) })),
        valueOf: statusOf,
      },
    ],
    groupings: [
      {
        value: 'area',
        label: t('organize.areaObjective'),
        groupOf: (line) => ({
          levels: [
            {
              key: line.area,
              label: areaName(line.area) ?? '',
              color: areaColor[line.area],
              link: <Link to={visionAreaPath(line.area)} />,
            },
            objectiveLevel(line),
          ],
          order: orderOf(line),
        }),
      },
      {
        value: 'objective',
        label: t('organize.objective'),
        groupOf: (line) => ({ levels: [objectiveLevel(line)], order: orderOf(line) }),
      },
      {
        value: 'status',
        label: t('today:filters.status'),
        groupOf: (line) => {
          const status = statusOf(line);
          return {
            levels: [{ key: status, label: t(`organize.${status}`) }],
            order: STATUSES.indexOf(status),
          };
        },
      },
      { value: 'none', label: t('today:organize.none') },
    ],
    sorts: [
      date,
      { value: 'name', label: t('today:organize.name') },
      {
        value: 'progress',
        label: t('today:filters.progress'),
        compare: (a, b) => shareOf(b) - shareOf(a),
      },
    ],
  };
}
