import type { CategoryColor } from '@mikairo/ui';
import type { ReactElement } from 'react';

/** The values chosen per filter, by its `id`; a filter with nothing chosen lets everything in. */
export type ChosenValues = Record<string, readonly string[]>;

/** A filter of a section: a dropdown that takes several values. */
export interface OrganizeFilter<Item> {
  /** A key unique within the section; `group` and `sort` are taken. */
  id: string;
  label: string;
  /** What nothing chosen reads as, such as "All". */
  allLabel: string;
  /** Several chosen values in a few words, such as "2 areas". */
  countLabel: (count: number) => string;
  /** Every value, also the ones no item has today. */
  options: readonly { color?: CategoryColor; label: string; value: string }[];
  /** The value of an item, one of the options. */
  valueOf: (item: Item) => string;
}

/** A level of the heading of a group. Groups with the same first `key` belong together. */
export interface OrganizeLevel {
  key: string;
  label: string;
  /** A dot before the label of the outer level, such as the colour of a life area. */
  color?: CategoryColor | undefined;
  /** A link the label renders in. */
  link?: ReactElement;
}

/** A way to group the items; without `groupOf` they are one list with no headings. */
export interface OrganizeGrouping<Item> {
  value: string;
  label: string;
  /**
   * The heading an item goes under, from the outer level to the inner one, such as area and then
   * category; nothing for an item without a group, which goes last with no heading.
   */
  groupOf?: (item: Item) =>
    | {
        levels: readonly [OrganizeLevel, ...OrganizeLevel[]];
        /** Lower goes first. */ order?: number;
      }
    | undefined;
}

/** A way to sort the items of every group; a tie goes by name. */
export interface OrganizeSort<Item> {
  value: string;
  label: string;
  /** Leave it out to sort by name. */
  compare?: (a: Item, b: Item) => number;
}

export interface OrganizedGroup<Item> {
  key: string;
  /** The heading, from the outer level to the inner one; empty for a plain list. */
  levels: readonly OrganizeLevel[];
  items: Item[];
}

/** The items that match every filter; within a filter, any of its values. */
export const applyFilters = <Item>(
  items: readonly Item[],
  filters: readonly OrganizeFilter<Item>[],
  chosen: ChosenValues,
): Item[] =>
  items.filter((item) =>
    filters.every(({ id, valueOf }) => {
      const values = chosen[id];
      return !values?.length || values.includes(valueOf(item));
    }),
  );

/** The items in the order of `sort`, then by name in the reader's language. */
export function sortItems<Item>(
  items: readonly Item[],
  sort: OrganizeSort<Item> | undefined,
  nameOf: (item: Item) => string,
  locale: string,
): Item[] {
  const { compare } = new Intl.Collator(locale);
  return [...items].sort((a, b) => sort?.compare?.(a, b) || compare(nameOf(a), nameOf(b)));
}

/**
 * The items under their headings, in the order they come. A group takes the lowest `order` of its
 * items; those with the same order go by name, level by level.
 */
export function groupItems<Item>(
  items: readonly Item[],
  grouping: OrganizeGrouping<Item> | undefined,
  locale: string,
): OrganizedGroup<Item>[] {
  const { compare } = new Intl.Collator(locale);
  const groups = new Map<string, OrganizedGroup<Item> & { order: number }>();
  const rest: Item[] = [];
  for (const item of items) {
    const found = grouping?.groupOf?.(item);
    if (!found) {
      rest.push(item);
      continue;
    }
    const key = found.levels.map((level) => level.key).join('/');
    const order = found.order ?? 0;
    const group = groups.get(key);
    if (group) {
      group.items.push(item);
      group.order = Math.min(group.order, order);
    } else groups.set(key, { key, levels: found.levels, items: [item], order });
  }
  const byName = (a: readonly OrganizeLevel[], b: readonly OrganizeLevel[]) => {
    for (const [index, level] of a.entries()) {
      const difference = compare(level.label, b[index]?.label ?? '');
      if (difference) return difference;
    }
    return a.length - b.length;
  };
  return [
    ...[...groups.values()]
      .sort((a, b) => a.order - b.order || byName(a.levels, b.levels))
      .map(({ key, levels, items }) => ({ key, levels, items })),
    ...(rest.length > 0 ? [{ key: 'other', levels: [], items: rest }] : []),
  ];
}
