import type { CategoryColor } from '@mikairo/ui';
import { type Branch, nameIn } from '@/features/habits/habit-list/habit-groups';
import { areaColor } from '@/shared/lib/life-areas';

/** The colour of the area of a habit and its path: area, category and subcategory. */
export function categoryOf(
  branch: Branch | undefined,
  locale: string,
): { color: CategoryColor; path: string } | undefined {
  if (!branch) return undefined;
  return {
    color: areaColor[branch.area.key] ?? 'slate',
    path: [branch.area, branch.category, branch.subcategory]
      .map((item) => nameIn(item, locale))
      .join(' · '),
  };
}
