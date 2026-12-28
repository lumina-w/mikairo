import { describe, expect, it } from 'vitest';
import {
  itemsFrom,
  type ListDraft,
  listProblem,
  type RoutineList,
  weekdaysOf,
  withList,
  withoutList,
} from '@/features/routines/routine-week';

const legs: RoutineList = {
  id: 'legs',
  habit: 'gym',
  weekday: 1,
  name: 'Pierna',
  items: [
    { id: 'a', text: 'Sentadillas' },
    { id: 'b', text: 'Zancadas' },
  ],
  in_today: true,
};
const gym = { frequency: 'weekly' as const, monthly_mode: null, schedule_days: [1, 3, 5] };
const draft: ListDraft = { habit: 'gym', days: [3], name: 'Espalda', text: 'Remo\n\n Dominadas ' };

describe('the weekdays a list can go on (decision 4)', () => {
  it('are the ones of the habit, or any when it has none', () => {
    expect(weekdaysOf(gym)).toEqual([1, 3, 5]);
    expect(weekdaysOf({ ...gym, frequency: 'quarterly' })).toHaveLength(7);
    expect(
      weekdaysOf({ frequency: 'monthly', monthly_mode: 'any_day', schedule_days: null }),
    ).toHaveLength(7);
  });
});

describe('the items of the text', () => {
  it('keep their id when they move, change or stay', () => {
    expect(itemsFrom('Zancadas\nSentadillas', legs.items)).toEqual([
      { id: 'b', text: 'Zancadas' },
      { id: 'a', text: 'Sentadillas' },
    ]);
    expect(itemsFrom('Sentadillas 3 x 12\nZancadas\nPrensa', legs.items)).toEqual([
      { id: 'a', text: 'Sentadillas 3 x 12' },
      { id: 'b', text: 'Zancadas' },
      { text: 'Prensa' },
    ]);
  });

  it('never give one id twice', () => {
    const ids = itemsFrom('Zancadas\nZancadas\nSentadillas', legs.items).map((item) => item.id);
    expect(ids.filter(Boolean)).toHaveLength(new Set(ids.filter(Boolean)).size);
  });
});

describe('saving a list', () => {
  it('adds one for each day and keeps the rest', () => {
    const week = withList([legs], { ...draft, days: [5, 3] });
    expect(week.map((list) => [list.id, list.weekday])).toEqual([
      ['legs', 1],
      [undefined, 3],
      [undefined, 5],
    ]);
    expect(week[1]?.items).toEqual([{ text: 'Remo' }, { text: 'Dominadas' }]);
    expect(week[0]).not.toHaveProperty('in_today');
  });

  it('copies an edited list to another day, or moves it', () => {
    const edited: ListDraft = { ...draft, name: 'Pierna', text: 'Sentadillas\nZancadas' };
    const copied = withList([legs], { ...edited, days: [1, 3] }, legs);
    expect(copied.map((list) => [list.id, list.weekday])).toEqual([
      ['legs', 1],
      [undefined, 3],
    ]);
    expect(copied[1]?.items[0]).toEqual({ text: 'Sentadillas' });
    expect(withList([legs], { ...edited, days: [5] }, legs)).toMatchObject([
      { id: 'legs', weekday: 5 },
    ]);
  });

  it('takes one out', () => {
    expect(withoutList([legs], 'legs')).toEqual([]);
  });
});

describe('what a list needs', () => {
  it.each([
    [{}, undefined],
    [{ days: [] }, 'days'],
    [{ days: [2] }, 'notDue'],
    [{ days: [1] }, 'taken'],
    [{ name: '  ' }, 'name'],
    [{ text: ' \n ' }, 'items'],
    [{ text: 'x\n'.repeat(21) }, 'tooMany'],
    [{ text: 'x'.repeat(121) }, 'long'],
  ] as const)('%j: %s', (over, problem) => {
    expect(listProblem({ ...draft, ...over }, gym, [legs])).toBe(problem);
  });

  it('asks for a habit first', () => {
    expect(listProblem(draft, undefined, [])).toBe('habit');
  });
});
