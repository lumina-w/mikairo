import { describe, expect, it } from 'vitest';
import {
  applyFilters,
  groupItems,
  type OrganizeFilter,
  type OrganizeGrouping,
  sortItems,
} from '@/features/today/organize/organize';

interface Item {
  name: string;
  area: string;
  topic?: string;
  status: string;
  streak: number;
}
const items: Item[] = [
  { name: 'Run', area: 'Health', topic: 'Body', status: 'met', streak: 2 },
  { name: 'Árbol', area: 'Work', topic: 'Focus', status: 'pending', streak: 5 },
  { name: 'Eat', area: 'Health', topic: 'Food', status: 'pending', streak: 2 },
  { name: 'Loose', area: 'Home', status: 'met', streak: 9 },
];
const names = (list: readonly Item[]) => list.map((item) => item.name);

const filter = (id: 'area' | 'status'): OrganizeFilter<Item> => ({
  id,
  label: id,
  allLabel: 'All',
  countLabel: String,
  options: [],
  valueOf: (item) => item[id],
});
const filters = [filter('area'), filter('status')];

describe('applyFilters', () => {
  it('lets everything in with nothing chosen', () => {
    expect(applyFilters(items, filters, {})).toHaveLength(4);
    expect(applyFilters(items, filters, { area: [] })).toHaveLength(4);
  });

  it('matches any value of a filter and every filter', () => {
    expect(names(applyFilters(items, filters, { area: ['Health', 'Work'] }))).toEqual([
      'Run',
      'Árbol',
      'Eat',
    ]);
    expect(
      names(applyFilters(items, filters, { area: ['Health', 'Work'], status: ['pending'] })),
    ).toEqual(['Árbol', 'Eat']);
    expect(applyFilters(items, filters, { area: ['Money'] })).toEqual([]);
  });
});

describe('sortItems', () => {
  const nameOf = (item: Item) => item.name;
  it('goes by name in the language of the reader, and breaks a tie by name', () => {
    const byName = { value: 'name', label: 'Name' };
    expect(names(sortItems(items, byName, nameOf, 'es'))).toEqual(['Árbol', 'Eat', 'Loose', 'Run']);
    const byStreak = {
      value: 'streak',
      label: 'Streak',
      compare: (a: Item, b: Item) => b.streak - a.streak,
    };
    expect(names(sortItems(items, byStreak, nameOf, 'es'))).toEqual([
      'Loose',
      'Árbol',
      'Eat',
      'Run',
    ]);
  });
});

describe('groupItems', () => {
  const byArea: OrganizeGrouping<Item> = {
    value: 'area',
    label: 'Area',
    groupOf: ({ area, topic }) =>
      topic
        ? {
            levels: [
              { key: area, label: area },
              { key: topic, label: topic },
            ],
          }
        : undefined,
  };

  it('keeps the groups of an area together, by name, and the items without one last', () => {
    expect(
      groupItems(items, byArea, 'en').map(({ key, levels, items: list }) => [
        key,
        levels.length,
        names(list),
      ]),
    ).toEqual([
      ['Health/Body', 2, ['Run']],
      ['Health/Food', 2, ['Eat']],
      ['Work/Focus', 2, ['Árbol']],
      ['other', 0, ['Loose']],
    ]);
  });

  it('puts first the group with the lowest order among its items', () => {
    const urgentFirst: OrganizeGrouping<Item> = {
      value: 'urgent',
      label: 'Urgent',
      groupOf: ({ area, streak }) => ({
        levels: [{ key: area, label: area }],
        order: streak === 5 ? 0 : 1,
      }),
    };
    expect(groupItems(items, urgentFirst, 'en').map(({ key }) => key)).toEqual([
      'Work',
      'Health',
      'Home',
    ]);
  });

  it('is one plain list without a grouping, and nothing without items', () => {
    expect(groupItems(items, { value: 'none', label: 'None' }, 'en')).toEqual([
      { key: 'other', levels: [], items },
    ]);
    expect(groupItems([], byArea, 'en')).toEqual([]);
  });
});
