import { beforeAll, describe, expect, it } from 'vitest';
import { habitFacts } from '@/features/habits/habit-list/habit-facts';
import type { HabitEntry } from '@/features/habits/habit-list/habit-links';
import type { Habit } from '@/features/habits/use-habits';
import { example } from '@/mocks/examples';
import { i18n, initI18n } from '@/shared/i18n/i18n';

const base = example<Habit>('getHabit');
const facts = (patch: Partial<Habit>, links: Partial<HabitEntry> = {}) =>
  habitFacts(
    {
      habit: {
        ...base,
        status: 'active',
        kind: 'positive',
        link_type: 'free',
        unit: 'minutes',
        minimum: 10,
        target: 30,
        calendar_link_broken: false,
        current_horizon: null,
        scheduled_config: null,
        ...patch,
      },
      branch: undefined,
      goal: null,
      objective: null,
      ...links,
    },
    i18n.t,
    'en',
  );

beforeAll(async () => {
  await initI18n();
  await i18n.changeLanguage('en');
  await i18n.loadNamespaces(['habitList', 'habitForm', 'habitDetail', 'onboarding']);
});

describe('what the card of a habit says (flow 07)', () => {
  it('names the minimum and the target, or the limit and the ideal of a habit to quit', () => {
    expect(facts({}).rules).toEqual([
      expect.stringMatching(/^Minimum 10 /),
      expect.stringMatching(/^Target 30 /),
    ]);
    expect(facts({ kind: 'negative', minimum: 5, target: 0 }).rules).toEqual([
      expect.stringMatching(/^Limit 5 /),
      expect.stringMatching(/^Ideal 0 /),
    ]);
  });

  it('says one amount when both are equal, and none for a yes or no habit', () => {
    expect(facts({ minimum: 10, target: 10 }).rules).toHaveLength(1);
    expect(facts({ unit: 'yes_no', minimum: 1, target: 1 }).rules).toEqual([]);
  });

  it('opens the goal or the sub-goal it feeds, or the objective, or says it has none', () => {
    const goal = {
      id: 's1',
      title: 'Sub',
      status: 'active' as const,
      parent: { id: 'g1', title: 'Goal' },
    };
    expect(facts({}, { goal }).target).toEqual({
      label: 'Goal: Sub',
      opens: { kind: 'goal', id: 's1', title: 'Sub' },
    });
    expect(
      facts({}, { objective: { id: 'o1', title: 'Objective', closed: false } }).target,
    ).toEqual({
      label: 'Objective: Objective',
      opens: { kind: 'objective', id: 'o1', title: 'Objective' },
    });
    expect(facts({}).target).toEqual({ label: 'No goal' });
    expect(facts({}, { goal: undefined }).target).toBeUndefined();
  });

  it('shows the end of the horizon and what waits, only while the habit is active', () => {
    const patch: Partial<Habit> = {
      link_type: 'calendar',
      calendar_link_broken: true,
      current_horizon: {
        ...base.current_horizon!,
        end_date: '2027-01-15',
        archive_offered_at: null,
      },
      scheduled_config: {
        effective_from: '2027-01-04',
      } as Habit['scheduled_config'],
    };
    const active = facts(patch);
    expect(active.horizon).toMatch(/^Horizon until .*2027/);
    expect(active.notices).toEqual([
      { label: 'Calendar unlinked', tone: 'warning' },
      { label: expect.stringMatching(/^Changes on .*2027/), tone: 'info' },
    ]);
    const archived = facts({ ...patch, status: 'archived' });
    expect(archived.horizon).toBeUndefined();
    expect(archived.notices).toEqual([]);
  });
});
