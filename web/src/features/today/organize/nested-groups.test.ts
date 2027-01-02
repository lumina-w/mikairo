import { createElement, isValidElement } from 'react';
import { describe, expect, it } from 'vitest';
import { nestGroups } from '@/features/today/organize/nested-groups';
import type { OrganizedGroup } from '@/features/today/organize/organize';

const group = (path: string[], ...items: string[]): OrganizedGroup<string> => ({
  key: path.join('/') || 'other',
  levels: path.map((key) => ({ key, label: key.toUpperCase(), link: createElement('a') })),
  items,
});
const nest = (groups: OrganizedGroup<string>[], grouping = 'area') =>
  nestGroups(groups, {
    grouping,
    count: (items) => ({
      done: items.filter((item) => item === 'done').length,
      total: items.length,
    }),
    render: (item, level) => createElement(`h${level}`, { key: item }, item),
  });

describe('nestGroups', () => {
  it('joins the groups of one area in the place of the first, also when they come apart', () => {
    const result = nest([
      group(['health', 'food'], 'done'),
      group(['home', 'clean'], 'b'),
      group(['health', 'body'], 'c'),
    ]);
    expect(result.map(({ key, label, done, total }) => [key, label, done, total])).toEqual([
      ['area/health', 'HEALTH', 1, 2],
      ['area/home', 'HOME', 0, 1],
    ]);
    expect(result[0]?.subgroups.map(({ heading }) => heading?.label)).toEqual(['FOOD', 'BODY']);
    // The dot is for the habits, never for the path of the group.
    expect(result[0]).not.toHaveProperty('color');
  });

  it('has one list inside a group with one level', () => {
    const [late] = nest([group(['late'], 'a')], 'status');
    expect(late).toMatchObject({ key: 'status/late', subgroups: [{ key: 'all' }] });
    expect(late?.subgroups[0]).not.toHaveProperty('heading');
  });

  it('shows no inner heading for a level without a link', () => {
    const plain = {
      ...group(['health', 'food'], 'a'),
      levels: ['health', 'food'].map((key) => ({ key, label: key })),
    };
    expect(nest([plain])[0]?.subgroups[0]).not.toHaveProperty('heading');
  });

  it('leaves a plain list and an area without a name with no label', () => {
    expect(nest([group([], 'a')], 'none')[0]).not.toHaveProperty('label');
    const unknown = { ...group(['health'], 'a'), levels: [{ key: 'health', label: '' }] };
    expect(nest([unknown])[0]).not.toHaveProperty('label');
  });

  it('puts the headings of the items one level under the name of their group', () => {
    const typeOf = (groups: OrganizedGroup<string>[]) => {
      const item = nest(groups)[0]?.subgroups[0]?.items[0];
      return isValidElement(item) ? item.type : undefined;
    };
    expect(typeOf([group(['health'], 'a')])).toBe('h4');
    expect(typeOf([group([], 'a')])).toBe('h3');
  });
});
