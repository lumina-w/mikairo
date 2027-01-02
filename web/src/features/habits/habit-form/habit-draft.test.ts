import { describe, expect, it } from 'vitest';
import {
  draftFromHabit,
  draftProblems,
  type HabitDraft,
  needsMonthDayConfirmation,
  newDraft,
  toHabitCreate,
  toHabitUpdate,
} from '@/features/habits/habit-form/habit-draft';
import { example } from '@/mocks/examples';
import type { components } from '@/shared/api/schema.gen';

type LifeAreaTree = components['schemas']['LifeAreaTree'];
type Subcategory = components['schemas']['Subcategory'];
type Habit = components['schemas']['Habit'];

const [health] = example<LifeAreaTree[]>('getLifeAreaTree');
const water = health?.categories[0]?.subcategories[0] as Subcategory;
const quitting: Subcategory = { ...water, polarity: 'quit', allowed_units: ['yes_no', 'times'] };
const TODAY = '2026-12-22';

function draft(patch: Partial<HabitDraft> = {}): HabitDraft {
  return {
    ...newDraft(water, 'cop'),
    title: 'Tomar agua',
    unit: 'times',
    minimum: 6,
    target: 8,
    ...patch,
  };
}

describe('the habit form schema (flow 06)', () => {
  it('checks the title: 3 to 60 characters and no digits', () => {
    expect(draftProblems(draft({ title: 'ab' }), TODAY)).toContain('title');
    expect(draftProblems(draft({ title: 'Leer 20 páginas' }), TODAY)).toContain('titleDigits');
    expect(draftProblems(draft(), TODAY)).toEqual([]);
  });

  it('asks a build habit for a minimum above zero and a target not below it', () => {
    expect(draftProblems(draft({ minimum: 0 }), TODAY)).toContain('minimum');
    expect(draftProblems(draft({ minimum: 8, target: 6 }), TODAY)).toContain('target');
    expect(draftProblems(draft({ minimum: 8, target: 6, sameAsMinimum: true }), TODAY)).toEqual([]);
  });

  it('lets a quit habit have a limit of zero and a target between zero and the limit', () => {
    const quit = draft({ subcategory: quitting, minimum: 0, target: 0 });
    expect(draftProblems(quit, TODAY)).toEqual([]);
    expect(draftProblems({ ...quit, minimum: 2, target: 3 }, TODAY)).toContain('target');
  });

  it('needs a series and a goal for a calendar habit', () => {
    const problems = draftProblems(draft({ linkType: 'calendar' }), TODAY);
    expect(problems).toEqual(expect.arrayContaining(['series', 'goal']));
  });

  it('checks the days each frequency asks for and the end', () => {
    expect(draftProblems(draft({ days: [] }), TODAY)).toContain('days');
    expect(
      draftProblems(
        draft({ frequency: 'monthly', monthlyMode: 'nth_weekday', days: [1, 3] }),
        TODAY,
      ),
    ).toContain('nthDay');
    expect(
      draftProblems(
        draft({ frequency: 'monthly', monthlyMode: 'month_days', monthDays: [] }),
        TODAY,
      ),
    ).toContain('monthDays');
    expect(draftProblems(draft({ frequency: 'quarterly', days: [] }), TODAY)).toEqual([]);
    expect(draftProblems(draft({ recurrenceEnd: 'on_date', endDate: TODAY }), TODAY)).toContain(
      'endDate',
    );
    expect(draftProblems(draft({ recurrenceEnd: 'after_count', endCount: 1 }), TODAY)).toContain(
      'endCount',
    );
  });
});

describe('the body of POST /habits', () => {
  it('sends a weekly habit with its times capped by the chosen days', () => {
    const body = toHabitCreate(draft({ frequency: 'weekly', days: [5, 1, 3], timesPerPeriod: 5 }));
    expect(body).toMatchObject({
      link_type: 'free',
      frequency: 'weekly',
      schedule_days: [1, 3, 5],
      times_per_period: 3,
      start: 'today',
      horizon_days: 30,
    });
    expect(body).not.toHaveProperty('monthly_mode');
  });

  it('sends each monthly form with only its own fields', () => {
    expect(
      toHabitCreate(
        draft({ frequency: 'monthly', monthlyMode: 'nth_weekday', nthWeek: 5, days: [2] }),
      ),
    ).toMatchObject({ monthly_mode: 'nth_weekday', nth_week: 5, schedule_days: [2] });
    const days = toHabitCreate(
      draft({ frequency: 'monthly', monthlyMode: 'month_days', monthDays: [31, 1] }),
      true,
    );
    expect(days).toMatchObject({ month_days: [1, 31], month_days_confirmed: true });
    expect(days).not.toHaveProperty('schedule_days');
  });

  it('sends X times a month on any day with no weekdays, up to 28 (flow 23)', () => {
    const body = toHabitCreate(
      draft({ frequency: 'monthly', monthlyMode: 'any_day', timesPerPeriod: 40 }),
    );
    expect(body).toMatchObject({ monthly_mode: 'any_day', times_per_period: 28 });
    expect(body).not.toHaveProperty('schedule_days');
  });

  it('asks to confirm a month day above 28 only', () => {
    expect(
      needsMonthDayConfirmation(
        draft({ frequency: 'monthly', monthlyMode: 'month_days', monthDays: [28] }),
      ),
    ).toBe(false);
    expect(
      needsMonthDayConfirmation(
        draft({ frequency: 'monthly', monthlyMode: 'month_days', monthDays: [29] }),
      ),
    ).toBe(true);
  });

  it('turns glasses into whole millilitres', () => {
    const body = toHabitCreate(
      draft({ unit: 'milliliters', serving: 250, minimum: 8, target: 12, moments: ['morning'] }),
    );
    expect(body).toMatchObject({
      unit: 'milliliters',
      serving: 250,
      minimum: 2000,
      target: 3000,
      moments: ['morning'],
    });
  });

  it('sends dollars as cents and a serving only for a volume habit', () => {
    const savings: Subcategory = { ...water, allowed_units: ['money'], suggestions: [] };
    expect(
      toHabitCreate(
        draft({ subcategory: savings, unit: 'money', currency: 'usd', minimum: 10, target: 12.5 }),
      ),
    ).toMatchObject({ currency: 'usd', minimum: 1000, target: 1250 });
    const times = toHabitCreate(draft({ unit: 'times', serving: 250, minimum: 2, target: 3 }));
    expect(times).toMatchObject({ minimum: 2, target: 3 });
    expect(times).not.toHaveProperty('serving');
  });

  it('copies the minimum into the target when they are the same', () => {
    expect(toHabitCreate(draft({ minimum: 5, target: 9, sameAsMinimum: true }))).toMatchObject({
      minimum: 5,
      target: 5,
    });
  });

  it('sends a calendar habit in minutes with its series and goal', () => {
    const body = toHabitCreate(
      draft({ linkType: 'calendar', series: 's1', goal: 'g1', unit: 'times' }),
    );
    expect(body).toMatchObject({
      link_type: 'calendar',
      calendar_series: 's1',
      goal: 'g1',
      unit: 'minutes',
    });
  });

  it('never asks nor sends the frequency of a calendar habit (R14)', () => {
    const calendar = draft({
      linkType: 'calendar',
      series: 's1',
      goal: 'g1',
      frequency: 'monthly',
      monthlyMode: 'month_days',
      monthDays: [31],
    });
    const body = toHabitCreate(calendar);
    for (const field of ['frequency', 'schedule_days', 'monthly_mode', 'month_days'])
      expect(body).not.toHaveProperty(field);
    expect(needsMonthDayConfirmation(calendar)).toBe(false);
    expect(draftProblems({ ...calendar, monthDays: [] }, '2026-11-09')).not.toContain('monthDays');
  });

  it('sends the end, the label, the description and the reminders in order', () => {
    const body = toHabitCreate(
      draft({
        recurrenceEnd: 'after_count',
        endCount: 12,
        label: 'l1',
        description: '  Con cada comida ',
        reminders: ['20:00', '07:30'],
        extraUnit: 'milliliters',
      }),
    );
    expect(body).toMatchObject({
      recurrence_end: 'after_count',
      end_count: 12,
      label: 'l1',
      description: 'Con cada comida',
      extra_unit: 'milliliters',
      reminders: [
        { local_time: '07:30', enabled: true },
        { local_time: '20:00', enabled: true },
      ],
    });
  });
});

describe('the edit body of flow 07', () => {
  const habit: Habit = { ...example<Habit>('getHabit'), serving: null, currency: null };
  const opened = () => draftFromHabit(habit, water, ['09:00']);

  it('sends nothing but the version when nothing changed', () => {
    expect(toHabitUpdate(opened(), habit)).toEqual({
      month_days_confirmed: false,
      updated_at: habit.updated_at,
    });
  });

  it('sends the changed rule in the contract units', () => {
    const body = toHabitUpdate(
      { ...opened(), minimum: 2500, frequency: 'weekly', days: [1, 3, 5], timesPerPeriod: 2 },
      habit,
    );
    expect(body).toEqual({
      minimum: 2500,
      frequency: 'weekly',
      schedule_days: [1, 3, 5],
      times_per_period: 2,
      month_days_confirmed: false,
      updated_at: habit.updated_at,
    });
  });

  it('never sends a horizon that a goal or a checkpoint sets', () => {
    const sent = (saved: Habit, patch: Partial<HabitDraft>) =>
      toHabitUpdate({ ...draftFromHabit(saved, water, []), ...patch }, saved);
    const calendar: Habit = { ...habit, link_type: 'calendar', horizon_days: 30 };
    // Chosen before the goal was.
    const joined = sent({ ...calendar, goal: null }, { horizon: 90, goal: 'g1' });
    expect(joined).toMatchObject({ goal: 'g1' });
    expect(joined).not.toHaveProperty('horizon_days');
    const moved = sent({ ...calendar, goal: 'g1' }, { goal: 'g2' });
    expect(moved).toMatchObject({ goal: 'g2' });
    expect(moved).not.toHaveProperty('horizon_days');
    // The API starts a 30-day horizon when a habit leaves its goal.
    const left = sent({ ...calendar, goal: 'g1' }, { goal: null });
    expect(left).toMatchObject({ goal: null });
    expect(left).not.toHaveProperty('horizon_days');
    expect(sent({ ...calendar, checkpoint: 'c1' }, { horizon: 90 })).not.toHaveProperty(
      'horizon_days',
    );
    expect(sent({ ...habit, goal: null }, { horizon: 90 })).toMatchObject({ horizon_days: 90 });
  });

  it('reads a USD amount back from cents', () => {
    const money: Habit = { ...habit, unit: 'money', currency: 'usd', minimum: 1250, target: 2000 };
    const values = draftFromHabit(money, water, []);
    expect([values.minimum, values.target, values.sameAsMinimum]).toEqual([12.5, 20, false]);
  });
});
