import { type Branch, nameIn } from '@/features/habits/habit-list/habit-groups';
import type { Today, TodayHabit } from '@/features/today/use-today';

type CalendarBlock = Today['calendar_blocks'][number];

export interface TodayHabitGroup {
  /** The key of the category, or `other` for the habits out of the tree. */
  key: string;
  /** The key of the area and the names of the heading; missing out of the tree. */
  branch?: { area: string; names: [area: string, category: string] };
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
  const groups = new Map<
    string,
    { branch: NonNullable<TodayHabitGroup['branch']>; habits: TodayHabit[] }
  >();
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
        branch: {
          area: branch.area.key,
          names: [nameIn(branch.area, locale), nameIn(branch.category, locale)],
        },
        habits: [item],
      });
  }
  return [
    ...[...groups]
      .map(([key, group]) => ({ key, ...group }))
      .sort(
        (a, b) =>
          compare(a.branch.names[0], b.branch.names[0]) ||
          compare(a.branch.names[1], b.branch.names[1]),
      ),
    ...(rest.length > 0 ? [{ key: 'other', habits: rest }] : []),
  ];
}

/** Whether a session of the block can start, or why not. */
export type BlockStart = 'ended' | 'noHabit' | 'open' | 'otherDay' | 'soon';

/** A session starts from 5 minutes before its block (R15). */
const EARLY_MS = 5 * 60_000;

export function blockStart(block: CalendarBlock, now: number): Exclude<BlockStart, 'otherDay'> {
  if (block.habits.length === 0) return 'noHabit';
  if (block.in_progress) return 'open';
  if (now >= Date.parse(block.end_at)) return 'ended';
  return now >= Date.parse(block.start_at) - EARLY_MS ? 'open' : 'soon';
}

/** The block in progress, then the next ones by hour, then those already over. */
export function blocksInOrder(blocks: readonly CalendarBlock[], now: number): CalendarBlock[] {
  const rank = (block: CalendarBlock) =>
    block.in_progress ? 0 : Date.parse(block.end_at) > now ? 1 : 2;
  return [...blocks].sort(
    (a, b) => rank(a) - rank(b) || Date.parse(a.start_at) - Date.parse(b.start_at),
  );
}
