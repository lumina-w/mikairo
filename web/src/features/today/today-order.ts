import type { CollapsibleSectionGroup } from '@mikairo/ui';
import { type Branch, nameIn } from '@/features/habits/habit-list/habit-groups';
import type { Today, TodayHabit } from '@/features/today/use-today';

type CalendarBlock = Today['calendar_blocks'][number];

export interface TodayHabitGroup extends Pick<CollapsibleSectionGroup, 'key' | 'path'> {
  habits: TodayHabit[];
}

/**
 * The habits by area and category, with groups and habits in alphabetical order. The card says the
 * subcategory; a habit out of the tree (or while it loads) goes last, with no heading.
 */
export function habitsByCategory(
  habits: readonly TodayHabit[],
  branches: ReadonlyMap<string, Branch>,
  locale: string,
): TodayHabitGroup[] {
  const { compare } = new Intl.Collator(locale);
  const groups = new Map<string, { path: [string, string]; habits: TodayHabit[] }>();
  const rest: TodayHabit[] = [];
  for (const item of [...habits].sort((a, b) => compare(a.habit.title, b.habit.title))) {
    const branch = branches.get(item.habit.subcategory);
    if (!branch) {
      rest.push(item);
      continue;
    }
    const group = groups.get(branch.category.key);
    if (group) group.habits.push(item);
    else
      groups.set(branch.category.key, {
        path: [nameIn(branch.area, locale), nameIn(branch.category, locale)],
        habits: [item],
      });
  }
  return [
    ...[...groups]
      .map(([key, group]) => ({ key, ...group }))
      .sort((a, b) => compare(a.path[0], b.path[0]) || compare(a.path[1], b.path[1])),
    ...(rest.length > 0 ? [{ key: 'other', habits: rest }] : []),
  ];
}

/** The block in progress, then the next ones by hour, then those already over. */
export function blocksInOrder(blocks: readonly CalendarBlock[], now: number): CalendarBlock[] {
  const rank = (block: CalendarBlock) =>
    block.in_progress ? 0 : Date.parse(block.end_at) > now ? 1 : 2;
  return [...blocks].sort(
    (a, b) => rank(a) - rank(b) || Date.parse(a.start_at) - Date.parse(b.start_at),
  );
}
