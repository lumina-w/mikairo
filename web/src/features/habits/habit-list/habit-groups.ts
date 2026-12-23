import type { Habit } from '@/features/habits/use-habits';
import type { components } from '@/shared/api/schema.gen';

type LifeAreaTree = components['schemas']['LifeAreaTree'];
type Label = components['schemas']['Label'];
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

export interface HabitGroup {
  key: string;
  /** The area or the label; null for the habits without a label. */
  title: string | null;
  habits: Habit[];
}

/** The habits by life area, in the order of the tree; habits out of the tree go last. */
export function byArea(
  habits: readonly Habit[],
  tree: readonly LifeAreaTree[],
  name: (area: LifeAreaTree) => string,
): HabitGroup[] {
  const branches = branchesOf(tree);
  const groups = tree.map((area) => ({ key: area.key, title: name(area), habits: [] as Habit[] }));
  const rest: Habit[] = [];
  for (const habit of habits) {
    const area = branches.get(habit.subcategory)?.area.key;
    const group = groups.find((item) => item.key === area);
    if (group) group.habits.push(habit);
    else rest.push(habit);
  }
  return [
    ...groups.filter((group) => group.habits.length > 0),
    ...(rest.length > 0 ? [{ key: 'other', title: null, habits: rest }] : []),
  ];
}

/** The habits by label, in the order of the labels; the habits without one go last. */
export function byLabel(habits: readonly Habit[], labels: readonly Label[]): HabitGroup[] {
  const groups = labels.map((label) => ({
    key: label.id,
    title: label.name,
    habits: habits.filter((habit) => habit.label === label.id),
  }));
  const known = new Set(labels.map((label) => label.id));
  const rest = habits.filter((habit) => !habit.label || !known.has(habit.label));
  return [
    ...groups.filter((group) => group.habits.length > 0),
    ...(rest.length > 0 ? [{ key: 'none', title: null, habits: rest }] : []),
  ];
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
