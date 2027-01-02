import { describe, expect, it } from 'vitest';
import {
  type FormPage,
  habitPages,
  holdsProblem,
  pageIndexOf,
} from '@/features/habits/habit-form/form-pages';
import { type HabitDraft, newDraft } from '@/features/habits/habit-form/habit-draft';
import { example } from '@/mocks/examples';
import type { components } from '@/shared/api/schema.gen';

type LifeAreaTree = components['schemas']['LifeAreaTree'];
type Subcategory = components['schemas']['Subcategory'];

const [area] = example<LifeAreaTree[]>('getLifeAreaTree');
const water = area?.categories[0]?.subcategories[0] as Subcategory;
const draft = (patch: Partial<HabitDraft> = {}): HabitDraft => ({
  ...newDraft({ ...water, allowed_units: ['yes_no'] }, 'cop'),
  unit: 'yes_no',
  ...patch,
});
const names = (pages: readonly FormPage[]) =>
  pages.map(({ step, parts }) => [step, ...parts].join(' '));

describe('the pages of the habit dialog', () => {
  it('asks only the place without a draft', () => {
    expect(names(habitPages(undefined, { wide: true }))).toEqual(['place']);
  });

  it('shows one part at a time on a phone and leaves out the ones without fields', () => {
    expect(names(habitPages(draft(), { wide: false }))).toEqual([
      'place',
      'name name',
      'name label',
      'link kind',
      'frequency frequency',
      'frequency days',
      'frequency end',
      'horizon',
      'reminders reminders',
      'reminders habit',
      'reminders plan',
    ]);
  });

  it('joins the short parts on a wide card', () => {
    expect(names(habitPages(draft({ reminders: ['07:00'] }), { wide: true }))).toEqual([
      'place',
      'name name label',
      'link kind',
      'frequency frequency days end',
      'horizon',
      'reminders reminders times',
      'reminders habit plan',
    ]);
  });

  it('leaves the end of a monthly habit on a page of its own', () => {
    const pages = (patch: Partial<HabitDraft>) =>
      names(habitPages(draft({ frequency: 'monthly', ...patch }), { wide: true })).filter((name) =>
        name.startsWith('frequency'),
      );
    expect(pages({ monthlyMode: 'weekdays' })).toEqual([
      'frequency frequency days',
      'frequency end',
    ]);
    expect(pages({ monthlyMode: 'month_days' })).toEqual([
      'frequency frequency',
      'frequency days',
      'frequency end',
    ]);
  });

  it('asks the goal of a calendar habit with its kind, and the series after it', () => {
    const link = names(habitPages(draft({ linkType: 'calendar' }), { wide: true })).filter((name) =>
      name.startsWith('link'),
    );
    expect(link).toEqual(['link kind goal', 'link series']);
  });

  it('shows the days of a calendar habit without asking them (R14)', () => {
    const pages = (wide: boolean) =>
      names(
        habitPages(
          draft({ linkType: 'calendar', frequency: 'monthly', monthlyMode: 'month_days' }),
          { wide },
        ),
      ).filter((name) => name.startsWith('frequency'));
    expect(pages(true)).toEqual(['frequency frequency end']);
    expect(pages(false)).toEqual(['frequency frequency', 'frequency end']);
  });

  it('puts the amounts with the unit and the horizon with the rest of the measure', () => {
    const milliliters = {
      ...draft({ unit: 'milliliters' }),
      subcategory: { ...water, allowed_units: ['milliliters'] },
    } as HabitDraft;
    const measure = (value: HabitDraft, editing = false) =>
      habitPages(value, { wide: true, editing }).filter(({ tab }) => tab === 'measure');
    const pages = measure(milliliters);
    expect(names(pages)).toEqual(['measure unit amounts', 'measure more horizon']);
    expect(pageIndexOf(pages, { step: 'horizon' })).toBe(1);
    // Two units take the room of the amounts and of the horizon.
    const both = { ...water, allowed_units: ['milliliters', 'minutes'] } as Subcategory;
    expect(names(measure({ ...milliliters, subcategory: both }))).toEqual([
      'measure unit',
      'measure amounts',
      'measure more',
      'horizon',
    ]);
  });

  it('gives many reminders a page of their own on the wide card', () => {
    const reminders = Array.from({ length: 7 }, (_, hour) => `0${String(hour)}:00`);
    const pages = names(habitPages(draft({ reminders }), { wide: true }));
    expect(pages).toContain('reminders reminders');
    expect(pages).toContain('reminders times');
  });

  it('lists what is fixed and leaves out the place and the review in an edit', () => {
    const pages = names(habitPages(draft(), { wide: true, editing: true }));
    expect(pages).toContain('fixed');
    expect(pages).not.toContain('place');
    expect(pages).not.toContain('reminders habit');
  });

  /** A habit measured in the units, the first one chosen. */
  const measured = (units: Subcategory['allowed_units'], patch: Partial<HabitDraft> = {}) =>
    draft({ subcategory: { ...water, allowed_units: units }, unit: units[0], ...patch });
  const edit = (value: HabitDraft, wide: boolean) => habitPages(value, { wide, editing: true });

  it('closes the measure of an edit with the horizon on the wide card, never on a phone', () => {
    const free = measured(['minutes']);
    expect(names(edit(free, true))).toEqual([
      'name name label',
      'fixed',
      'frequency frequency days end',
      'measure amounts',
      'measure more horizon',
      'reminders reminders',
    ]);
    expect(names(edit(free, false))).toEqual([
      'name name',
      'name label',
      'fixed',
      'frequency frequency',
      'frequency days',
      'frequency end',
      'measure amounts',
      'measure more',
      'horizon',
      'reminders reminders',
    ]);
    const pages = edit(free, true);
    expect(pageIndexOf(pages, { step: 'horizon' })).toBe(4);
    // Without the start to ask, a second unit leaves room for it.
    expect(names(edit(measured(['minutes', 'yes_no']), true))).toContain('measure more horizon');
  });

  it('keeps the horizon of a yes or no habit on a page when it has nothing to join', () => {
    expect(names(edit(draft(), true))).toContain('horizon');
    expect(names(edit(measured(['yes_no', 'minutes']), true))).toContain('measure more horizon');
  });

  it('puts the goal of a calendar habit with its name in an edit on the wide card', () => {
    const calendar = measured(['minutes'], { linkType: 'calendar' });
    expect(names(edit(calendar, true))).toEqual([
      'name name goal label',
      'link series',
      'fixed',
      'frequency frequency end',
      'measure amounts horizon',
      'reminders reminders',
    ]);
    expect(names(edit(calendar, false))).toEqual([
      'name name',
      'name label',
      'link series',
      'link goal',
      'fixed',
      'frequency frequency',
      'frequency end',
      'measure amounts',
      'horizon',
      'reminders reminders',
    ]);
    // A checkpoint takes the place of the goal.
    for (const wide of [true, false])
      expect(names(edit({ ...calendar, checkpoint: 'c1' }, wide)).join()).not.toContain('goal');
    // A free habit never changes its link.
    expect(names(edit(draft(), true)).join()).not.toMatch(/link|goal/);
  });

  it('leads a problem with the goal to the page that holds it', () => {
    const calendar = measured(['minutes'], { linkType: 'calendar' });
    for (const [wide, page] of [
      [true, 'name name goal label'],
      [false, 'link goal'],
    ] as const) {
      const pages = edit(calendar, wide);
      const holder = pages.filter((item) => holdsProblem(item, 'goal'));
      expect(names(holder)).toEqual([page]);
      expect(pages[pageIndexOf(pages, { step: 'link', part: 'goal' })]).toBe(holder[0]);
      expect(names(pages.filter((item) => holdsProblem(item, 'series')))).toEqual(['link series']);
    }
  });

  it('finds the page of a problem and falls back to the first one of its question', () => {
    const pages = habitPages(draft({ frequency: 'quarterly' }), { wide: false });
    const end = pages[pageIndexOf(pages, { step: 'frequency', part: 'end' })];
    expect(end && holdsProblem(end, 'endDate')).toBe(true);
    expect(end && holdsProblem(end, 'title')).toBe(false);
    expect(pages[pageIndexOf(pages, { step: 'frequency', part: 'days' })]?.parts).toEqual([
      'frequency',
    ]);
  });
});
