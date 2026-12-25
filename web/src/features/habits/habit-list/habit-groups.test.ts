import { describe, expect, it } from 'vitest';
import { byArea, byLabel, rowStreak } from '@/features/habits/habit-list/habit-groups';
import type { Habit } from '@/features/habits/use-habits';
import { example } from '@/mocks/examples';
import type { components } from '@/shared/api/schema.gen';

type LifeAreaTree = components['schemas']['LifeAreaTree'];
type Label = components['schemas']['Label'];

const tree = example<LifeAreaTree[]>('getLifeAreaTree');
const base = example<Habit>('getHabit');
const habit = (patch: Partial<Habit>): Habit => ({ ...base, ...patch });
const label = (id: string, name: string): Label => ({
  id,
  name,
  name_alt: null,
  created_locale: 'es',
  habits_count: 0,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
});
const inTree = tree[0]?.categories[0]?.subcategories[0]?.id ?? '';

describe('the views of the habit list (flow 07)', () => {
  it('groups by area in the order of the tree and leaves unknown branches last', () => {
    const groups = byArea(
      [habit({ id: 'a', subcategory: 'unknown' }), habit({ id: 'b', subcategory: inTree })],
      tree,
      (area) => area.name_es,
    );
    expect(groups.map((group) => [group.key, group.habits.map((item) => item.id)])).toEqual([
      ['health', ['b']],
      ['other', ['a']],
    ]);
  });

  it('groups by label and puts the habits without one at the end', () => {
    const groups = byLabel(
      [
        habit({ id: 'a', label: null }),
        habit({ id: 'b', label: 'l2' }),
        habit({ id: 'c', label: 'l1' }),
      ],
      [label('l1', 'Mañana'), label('l2', 'Noche'), label('l3', 'Vacía')],
    );
    expect(groups.map((group) => [group.title, group.habits.map((item) => item.id)])).toEqual([
      ['Mañana', ['c']],
      ['Noche', ['b']],
      [null, ['a']],
    ]);
  });

  it('shows the running streak of the shortest horizon', () => {
    const streak = (horizon: 'day' | 'week' | 'month', current: number) => ({
      horizon,
      current,
      best: current,
      started_on: null,
    });
    expect(
      rowStreak(habit({ streaks: [streak('week', 3), streak('day', 0), streak('month', 1)] })),
    ).toEqual({ count: 3, unit: 'weeks' });
    expect(rowStreak(habit({ streaks: [streak('day', 0)] }))).toBeUndefined();
  });
});
