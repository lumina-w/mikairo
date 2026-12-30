import { useTranslation } from 'react-i18next';
import { useLifeTree } from '@/features/categories/use-life-tree';
import type { Goal } from '@/features/goals/use-goals';
import { nameIn } from '@/features/habits/habit-list/habit-groups';

/** A step of the place of a goal: its area or its category. */
export interface GoalPlaceStep {
  key: string;
  label: string;
  /** The active goals that share it. */
  to: string;
}

/** The area and the category of a goal, named in the person's language; nothing while they load. */
export function useGoalPlaces() {
  const { i18n } = useTranslation();
  const locale = i18n.language;
  const tree = useLifeTree();
  return (goal: Pick<Goal, 'area'> & { category?: string | null }): GoalPlaceStep[] => {
    const area = tree.data?.find((item) => item.key === goal.area);
    const category = area?.categories.find((item) => item.key === goal.category);
    if (!area) return [];
    const path = `/goals?area=${area.key}`;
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
