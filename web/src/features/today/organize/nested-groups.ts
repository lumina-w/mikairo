import type { ReactElement } from 'react';
import type { OrganizedGroup } from '@/features/today/organize/organize';
import type { TodayGroup } from '@/features/today/today-section';
import { areaColor } from '@/shared/lib/life-areas';

/** Where a heading sits: under the name of a group it goes one level down. */
export type ItemLevel = 3 | 4;

/**
 * The organized items as the groups of a section of Today: the outer level opens and closes, the
 * inner one is a heading inside it. Groups with the same outer level become one, in the place of
 * the first. The keys say how the section is grouped, so what the person closed by area does not
 * close another grouping.
 */
export function nestGroups<Item>(
  groups: readonly OrganizedGroup<Item>[],
  {
    grouping,
    count,
    render,
  }: {
    /** The `value` of the grouping in force; only `area` has colours. */
    grouping: string;
    /** How far the items of a group are. */
    count: (items: readonly Item[]) => { done: number; total: number };
    render: (item: Item, headingLevel: ItemLevel) => ReactElement;
  },
): TodayGroup[] {
  const nested = new Map<string, OrganizedGroup<Item>[]>();
  for (const group of groups) {
    const key = group.levels[0]?.key ?? group.key;
    nested.set(key, [...(nested.get(key) ?? []), group]);
  }
  return [...nested].map(([key, inside]) => {
    const outer = inside[0]?.levels[0];
    return {
      key: `${grouping}/${key}`,
      // An area whose name is not known yet shows its items with no name.
      ...(outer?.label ? { label: outer.label } : {}),
      ...(outer?.label && outer.link ? { link: outer.link } : {}),
      ...(grouping === 'area' && outer ? { color: areaColor[key] ?? 'slate' } : {}),
      ...count(inside.flatMap(({ items }) => items)),
      subgroups: inside.map((group) => {
        const inner = group.levels[1];
        return {
          key: inner?.key ?? 'all',
          ...(inner
            ? {
                heading: {
                  label: inner.label,
                  ...(inner.link ? { link: inner.link } : {}),
                },
              }
            : {}),
          items: group.items.map((item) =>
            render(item, outer?.label || inner ? 4 : 3),
          ),
        };
      }),
    };
  });
}
