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
      'name name',
      'name label',
      'link kind',
      'frequency frequency days',
      'frequency end',
      'horizon',
      'reminders reminders times',
      'reminders habit',
      'reminders plan',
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

  it('lets a calendar habit move to another series or goal in an edit, never its link type', () => {
    const calendar = draft({ linkType: 'calendar' });
    const link = (value: HabitDraft, wide: boolean) =>
      names(habitPages(value, { wide, editing: true })).filter((name) => name.startsWith('link'));
    for (const wide of [true, false]) {
      expect(link(calendar, wide)).toEqual(['link series', 'link goal']);
      // A checkpoint takes the place of the goal.
      expect(link({ ...calendar, checkpoint: 'c1' }, wide)).toEqual(['link series']);
    }
    expect(names(habitPages(draft(), { wide: true, editing: true })).join()).not.toContain('link');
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
