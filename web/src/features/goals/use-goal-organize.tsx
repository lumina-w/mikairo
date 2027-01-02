import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { GOAL_HORIZONS } from '@/features/goals/goal-periods';
import type { Goal } from '@/features/goals/use-goals';
import { useGoalQuarter } from '@/features/goals/use-goal-quarter';
import { useGoalPlaces } from '@/features/goals/use-goal-places';
import { usePeriodRange } from '@/features/goals/use-period-range';
import type {
  OrganizeFilter,
  OrganizeGrouping,
  OrganizeSort,
} from '@/features/today/organize/organize';
import { useAreaFilter } from '@/features/today/organize/use-area-filter';

/**
 * The sections of Goals: `weeks` holds the weekly goals of a month and `weekMonth` the goals of the
 * month of a week.
 */
export type GoalSectionKind = 'due' | 'month' | 'week' | 'weekMonth' | 'weeks';

/** The value of the goals with no objective or category. */
const NONE = 'none';

/** One option per value the goals have, by name. */
function optionsOf(
  goals: readonly Goal[],
  optionOf: (goal: Goal) => { value: string; label: string } | null | undefined,
  locale: string,
) {
  const options = new Map(
    goals.flatMap((goal) => {
      const option = optionOf(goal);
      return option ? [[option.value, option] as const] : [];
    }),
  );
  return [...options.values()].sort((a, b) => a.label.localeCompare(b.label, locale));
}

/**
 * How a section of goals can be filtered, grouped and sorted; the first of each is the default. One
 * that holds a single horizon leaves the period out. `search` leads back to the section.
 */
export function useGoalOrganize(
  goals: readonly Goal[],
  kind: GoalSectionKind,
  search: string,
): {
  filters: OrganizeFilter<Goal>[];
  groupings: OrganizeGrouping<Goal>[];
  sorts: OrganizeSort<Goal>[];
} {
  const { t, i18n } = useTranslation('goals');
  const locale = i18n.language;
  const placesOf = useGoalPlaces();
  const quarterOf = useGoalQuarter();
  const range = usePeriodRange();
  const filter = (
    id: 'category' | 'objective' | 'period',
    options: OrganizeFilter<Goal>['options'],
    valueOf: (goal: Goal) => string,
  ): OrganizeFilter<Goal> => ({
    id,
    label: t(`filters.${id}.label`),
    allLabel: t(`filters.${id}.all`),
    countLabel: (count) => t(`filters.${id}.count`, { count }),
    options,
    valueOf,
  });

  const area = useAreaFilter<Goal>((goal) => goal.area);
  const category = filter(
    'category',
    optionsOf(
      goals,
      (goal) => {
        const step = placesOf(goal)[1];
        return step && { value: step.key, label: step.label };
      },
      locale,
    ),
    (goal) => goal.category ?? NONE,
  );
  const objective = filter(
    'objective',
    [
      ...optionsOf(
        goals,
        (goal) => {
          if (goal.objective) return { value: goal.objective.id, label: goal.objective.title };
          const quarter = quarterOf(goal);
          return quarter?.goal ? { value: quarter.goal, label: quarter.title } : undefined;
        },
        locale,
      ),
      { value: NONE, label: t('card.noObjective') },
    ],
    (goal) => goal.objective?.id ?? quarterOf(goal)?.goal ?? NONE,
  );
  const period = filter(
    'period',
    GOAL_HORIZONS.map((value) => ({ value, label: t(`horizon.${value}`) })),
    (goal) => goal.horizon,
  );
  /** One group per option, in the order of the options. */
  const byOption =
    ({ options, valueOf }: OrganizeFilter<Goal>) =>
    (goal: Goal) => {
      const order = options.findIndex(({ value }) => value === valueOf(goal));
      const option = options[order];
      return option && { levels: [{ key: option.value, label: option.label }] as const, order };
    };
  /** A level of the place of a goal, which leads to the goals of this section that share it. */
  const placeLevel = (step: { key: string; label: string }, place: string) => ({
    key: step.key,
    label: step.label,
    link: <Link to={`/goals?${place}&${search}`} />,
  });
  // Only the goals to close are of both horizons.
  const horizons = kind === 'due';
  return {
    filters: [...(horizons ? [period] : []), area, category, objective],
    groupings: [
      ...(kind === 'weeks'
        ? [
            {
              value: 'week',
              label: t('horizon.weekly'),
              groupOf: ({ period_start: start }: Goal) => ({
                levels: [{ key: start, label: range('weekly', start) }] as const,
                order: Date.parse(start),
              }),
            },
          ]
        : []),
      {
        value: 'area',
        label: t('group.area'),
        groupOf: (goal) => {
          const [first, second] = placesOf(goal);
          if (!first) return undefined;
          const inArea = `area=${first.key}`;
          const outer = placeLevel(first, inArea);
          return {
            levels: second
              ? [outer, placeLevel(second, `${inArea}&category=${second.key}`)]
              : [outer],
          };
        },
      },
      { value: 'objective', label: objective.label, groupOf: byOption(objective) },
      ...(horizons ? [{ value: 'period', label: period.label, groupOf: byOption(period) }] : []),
      { value: 'none', label: t('group.none') },
    ],
    sorts: [
      { value: 'name', label: t('sort.name') },
      {
        value: 'progress',
        label: t('sort.progress'),
        compare: (a, b) => b.progress_pct - a.progress_pct,
      },
      {
        value: 'deadline',
        label: t('sort.deadline'),
        compare: (a, b) => a.deadline.localeCompare(b.deadline),
      },
    ],
  };
}
