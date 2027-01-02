import type { Habit } from '@/features/habits/use-habits';
import type { components } from '@/shared/api/schema.gen';

type LifeAreaTree = components['schemas']['LifeAreaTree'];
type StreakHorizon = components['schemas']['StreakHorizon'];

/** Where a subcategory sits in the tree: its area and its category. */
export interface Branch {
  area: LifeAreaTree;
  category: LifeAreaTree['categories'][number];
  subcategory: LifeAreaTree['categories'][number]['subcategories'][number];
}

/** Every subcategory of the tree by id, with its branch. */
export function branchesOf(tree: readonly LifeAreaTree[]): Map<string, Branch> {
  const byId = new Map<string, Branch>();
  for (const area of tree)
    for (const category of area.categories)
      for (const subcategory of category.subcategories)
        byId.set(subcategory.id, { area, category, subcategory });
  return byId;
}

const STREAK_UNITS: Partial<Record<StreakHorizon, 'days' | 'weeks' | 'months'>> = {
  day: 'days',
  week: 'weeks',
  month: 'months',
};

/** The running streak a row shows: the shortest horizon with a current run (R9). */
export function rowStreak(
  habit: Habit,
): { count: number; unit: 'days' | 'weeks' | 'months' } | undefined {
  for (const horizon of ['day', 'week', 'month'] as const) {
    const streak = habit.streaks.find((item) => item.horizon === horizon);
    const unit = STREAK_UNITS[horizon];
    if (streak && streak.current > 0 && unit) return { count: streak.current, unit };
  }
  return undefined;
}

/** A tree node's name in the person's language, falling back to the other one. */
export function nameIn(
  item: { name_es: string | null; name_en: string | null },
  locale: string,
): string {
  const english = locale.startsWith('en');
  return (english ? item.name_en : item.name_es) ?? item.name_es ?? item.name_en ?? '';
}
