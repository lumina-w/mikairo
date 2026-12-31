import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { GOAL_HORIZONS } from '@/features/goals/goal-periods';
import type { GoalView } from '@/features/goals/goal-standing';
import type { Goal } from '@/features/goals/use-goals';
import { type GoalPlaceStep, useGoalPlaces } from '@/features/goals/use-goal-places';
import type {
  OrganizeFilter,
  OrganizeGrouping,
  OrganizeSort,
} from '@/features/today/organize/organize';
import { useAreaFilter } from '@/features/today/organize/use-area-filter';

/** The value of the goals with no objective or category. */
const NONE = 'none';
const RESULTS = ['approved', 'failed', 'rescheduled', 'archived'] as const;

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

/** How the goals of a tab can be filtered, grouped and sorted; the first of each is the default. */
export function useGoalOrganize(
  goals: readonly Goal[],
  view: GoalView,
): {
  filters: OrganizeFilter<Goal>[];
  groupings: OrganizeGrouping<Goal>[];
  sorts: OrganizeSort<Goal>[];
} {
  const { t, i18n } = useTranslation('goals');
  const locale = i18n.language;
  const placesOf = useGoalPlaces();
  const filter = (
    id: 'category' | 'objective' | 'period' | 'result',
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
        (goal) => goal.objective && { value: goal.objective.id, label: goal.objective.title },
        locale,
      ),
      { value: NONE, label: t('card.noObjective') },
    ],
    (goal) => goal.objective?.id ?? NONE,
  );
  const period = filter(
    'period',
    GOAL_HORIZONS.map((value) => ({ value, label: t(`horizon.${value}`) })),
    (goal) => goal.horizon,
  );
  const result = filter(
    'result',
    RESULTS.map((value) => ({ value, label: t(`status.${value}`) })),
    (goal) => goal.status,
  );
  /** One group per option, in the order of the options. */
  const byOption =
    ({ options, valueOf }: OrganizeFilter<Goal>) =>
    (goal: Goal) => {
      const order = options.findIndex(({ value }) => value === valueOf(goal));
      const option = options[order];
      return option && { levels: [{ key: option.value, label: option.label }] as const, order };
    };
  /** A level of the place of a goal, which leads to the goals of this tab that share it. */
  const placeLevel = ({ key, label, to }: GoalPlaceStep) => ({
    key,
    label,
    link: <Link to={view === 'now' ? to : `${to}&view=${view}`} />,
  });
  const newest = {
    value: 'newest',
    label: t('sort.newest'),
    compare: (a: Goal, b: Goal) => b.period_start.localeCompare(a.period_start),
  };

  return {
    filters: [period, area, category, objective, ...(view === 'past' ? [result] : [])],
    groupings: [
      {
        value: 'area',
        label: t('group.area'),
        groupOf: (goal) => {
          const [first, second] = placesOf(goal);
          if (!first) return undefined;
          return {
            levels: second ? [placeLevel(first), placeLevel(second)] : [placeLevel(first)],
          };
        },
      },
      { value: 'objective', label: objective.label, groupOf: byOption(objective) },
      { value: 'period', label: period.label, groupOf: byOption(period) },
      ...(view === 'past'
        ? [{ value: 'result', label: result.label, groupOf: byOption(result) }]
        : []),
      { value: 'none', label: t('group.none') },
    ],
    sorts: [
      ...(view === 'past' ? [newest] : []),
      { value: 'name', label: t('sort.name') },
      {
        value: 'progress',
        label: t('sort.progress'),
        compare: (a, b) => b.progress_pct - a.progress_pct,
      },
      ...(view === 'past'
        ? []
        : [
            {
              value: 'deadline',
              label: t('sort.deadline'),
              compare: (a: Goal, b: Goal) => a.deadline.localeCompare(b.deadline),
            },
          ]),
    ],
  };
}
