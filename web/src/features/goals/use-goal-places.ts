import { useTranslation } from 'react-i18next';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { goalViewOf } from '@/features/goals/goal-standing';
import { goalsPath } from '@/features/goals/goals-view';
import type { Goal } from '@/features/goals/use-goals';
import { nameIn } from '@/features/habits/habit-list/habit-groups';
import type { LocalDate } from '@/shared/lib/dates';

/** A step of the place of a goal: its area or its category. */
export interface GoalPlaceStep {
  key: string;
  label: string;
  /** The goals of the view that share it. */
  to: string;
}

/** The area and the category of a goal, named in the person's language; nothing while they load. */
export function useGoalPlaces() {
  const { i18n } = useTranslation();
  const locale = i18n.language;
  const tree = useLifeTree();
  return (
    goal: Pick<Goal, 'area'> & { category?: string | null },
    view = '/goals',
  ): GoalPlaceStep[] => {
    const area = tree.data?.find((item) => item.key === goal.area);
    const category = area?.categories.find((item) => item.key === goal.category);
    if (!area) return [];
    const path = `${view}${view.includes('?') ? '&' : '?'}area=${area.key}`;
    return [
      { key: area.key, label: nameIn(area, locale), to: path },
      ...(category
        ? [
            {
              key: category.key,
              label: nameIn(category, locale),
              to: `${path}&category=${category.key}`,
            },
          ]
        : []),
    ];
  };
}

/**
 * The steps down to a goal, from the main page that lists it: Goals, then its area and its category
 * in the week or month of the goal, or in the history once it is closed. The
 * objectives of the quarter are in the Quarter view of Vision, so theirs starts there.
 */
export function useGoalTrail() {
  const { t } = useTranslation(['goals', 'common']);
  const placesOf = useGoalPlaces();
  return (goal: Goal, today: LocalDate): Pick<GoalPlaceStep, 'label' | 'to'>[] => {
    if (goal.horizon !== 'quarterly')
      return [
        { label: t('common:nav.goals'), to: '/goals' },
        ...placesOf(
          goal,
          goalViewOf(goal, today) === 'past'
            ? '/goals?view=past'
            : goalsPath(goal.horizon, goal.period_start),
        ),
      ];
    const year = goal.period_start.slice(0, 4);
    const quarter = Math.ceil(Number(goal.period_start.slice(5, 7)) / 3);
    return [
      { label: t('common:nav.vision'), to: '/vision' },
      { label: year, to: `/vision?year=${year}` },
      {
        label: t('detail.quarter', { quarter }),
        to: `/vision?year=${year}&view=plan&quarter=${quarter}`,
      },
    ];
  };
}
