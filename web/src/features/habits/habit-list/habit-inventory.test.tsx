import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { type ReactNode, Suspense } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { type Branch, branchesOf } from '@/features/habits/habit-list/habit-groups';
import {
  entriesOf,
  type HabitEntry,
  missingCheckpoints,
} from '@/features/habits/habit-list/habit-links';
import { reviewReasons } from '@/features/habits/habit-list/habit-review';
import { useHabitInventory } from '@/features/habits/habit-list/use-habit-inventory';
import {
  filtersFromAddress,
  useHabitOrganize,
} from '@/features/habits/habit-list/use-habit-organize';
import type { Habit } from '@/features/habits/use-habits';
import { applyFilters, groupItems, sortItems } from '@/features/today/organize/organize';
import { example } from '@/mocks/examples';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { i18n, initI18n } from '@/shared/i18n/i18n';
import { setupMockServer } from '@/test/msw';

type Schemas = components['schemas'];

const server = setupMockServer();
const base = 'http://app.mikairo.localhost:5174/api/v1';
const tree = example<Schemas['LifeAreaTree'][]>('getLifeAreaTree');
const baseHabit = example<Habit>('getHabit');
const baseGoal = example<Schemas['Goal'][]>('listGoals')[0]!;
const baseSub = { ...baseGoal, category: null } as unknown as Schemas['Subgoal'];
const branch = [...branchesOf(tree).values()][0]!;

const habit = (id: string, patch: Partial<Habit> = {}): Habit => ({
  ...baseHabit,
  id,
  title: id,
  subcategory: branch.subcategory.id,
  status: 'active',
  link_type: 'free',
  goal: null,
  checkpoint: null,
  label: null,
  streaks: [],
  current_horizon: null,
  calendar_link_broken: false,
  follows_calendar: false,
  ...patch,
});
const goal = (id: string, patch: Partial<Schemas['Goal']> = {}): Schemas['Goal'] => ({
  ...baseGoal,
  id,
  title: `Goal ${id}`,
  status: 'active',
  checkpoint: null,
  subgoals: [],
  ...patch,
});
const objective = (id: string, checkpoint: string, state: Schemas['CheckpointState'] = 'open') =>
  ({
    id,
    title: `Objective ${id}`,
    checkpoints: [{ id: checkpoint, state }],
  }) as unknown as Schemas['Objective'];
const branches: ReadonlyMap<string, Branch> = branchesOf(tree);

describe('what a habit feeds (flow 07)', () => {
  it('names its goal, the parent of a sub-goal and the objective behind them', () => {
    const goals = [
      goal('g1', {
        checkpoint: 'c1',
        subgoals: [{ ...baseSub, id: 's1', title: 'Sub', status: 'active' }],
      }),
    ];
    const [own, sub, direct, free] = entriesOf(
      [
        habit('a', { goal: 'g1' }),
        habit('b', { goal: 's1' }),
        habit('c', { checkpoint: 'c1' }),
        habit('d'),
      ],
      branches,
      goals,
      [objective('o1', 'c1')],
    );
    expect(own).toMatchObject({ goal: { title: 'Goal g1' }, objective: { id: 'o1' } });
    expect(sub).toMatchObject({
      goal: { title: 'Sub', parent: { id: 'g1' } },
      objective: { id: 'o1' },
    });
    expect(direct).toMatchObject({ goal: null, objective: { id: 'o1', closed: false } });
    expect(free).toMatchObject({ goal: null, objective: null });
  });

  it('never says "no goal" of a link it could not read', () => {
    const [entry] = entriesOf([habit('a', { goal: 'g1' })], branches, undefined, []);
    expect(entry).toMatchObject({ goal: undefined, objective: undefined });
  });

  it('finds the checkpoints of another year, also behind a goal in use', () => {
    const goals = [goal('g1', { checkpoint: 'c2' }), goal('g2', { checkpoint: 'c3' })];
    expect(
      missingCheckpoints([habit('a', { goal: 'g1' }), habit('b', { checkpoint: 'c1' })], goals, [
        objective('o1', 'c1'),
      ]),
    ).toEqual(['c2']);
  });
});

describe('what needs a review (flow 07)', () => {
  const horizon = { ...baseHabit.current_horizon!, archive_offered_at: '2026-12-01T00:00:00Z' };
  const reasons = (
    patch: Partial<Habit>,
    goals: Schemas['Goal'][] = [],
    objectives: Schemas['Objective'][] = [],
  ) => reviewReasons(entriesOf([habit('a', patch)], branches, goals, objectives)[0]!);

  it('lists a broken link, a closed goal or checkpoint and an offer to archive', () => {
    expect(reasons({ link_type: 'calendar', calendar_link_broken: true })).toEqual(['brokenLink']);
    expect(
      reasons({ link_type: 'calendar', goal: 'g1' }, [goal('g1', { status: 'failed' })]),
    ).toEqual(['goalClosed']);
    expect(
      reasons({ link_type: 'calendar', checkpoint: 'c1' }, [], [objective('o1', 'c1', 'missed')]),
    ).toEqual(['checkpointClosed']);
    expect(reasons({ current_horizon: horizon })).toEqual(['archiveOffer']);
  });

  it('leaves out a habit in order, an unread goal and an archived habit', () => {
    expect(reasons({ link_type: 'calendar', goal: 'g1' }, [goal('g1')])).toEqual([]);
    expect(reasons({ link_type: 'calendar', goal: 'gone' })).toEqual([]);
    expect(reasons({ status: 'archived', current_horizon: horizon })).toEqual([]);
  });
});

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={shared}>
      <Suspense>{children}</Suspense>
    </QueryClientProvider>
  );
}
let shared: QueryClient;

beforeEach(async () => {
  mockSession.signedIn = true;
  shared = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await initI18n();
  await i18n.changeLanguage('en');
});

describe('filter and organize the habits (flow 07)', () => {
  const entries: HabitEntry[] = entriesOf(
    [
      habit('Walk', { goal: 'g1', frequency: 'weekly', created_at: '2026-12-03T00:00:00Z' }),
      habit('Read', { frequency: 'daily', created_at: '2026-12-05T00:00:00Z' }),
      habit('Swim', { goal: 's1', frequency: 'daily', created_at: '2026-12-04T00:00:00Z' }),
    ],
    branches,
    [goal('g1', { subgoals: [{ ...baseSub, id: 's1', title: 'Sub', status: 'active' }] })],
    [],
  );
  const organize = async () => {
    const { result } = renderHook(() => useHabitOrganize(entries, []), { wrapper });
    await waitFor(() => expect(result.current).not.toBeNull());
    return result.current;
  };
  const titles = (items: readonly HabitEntry[]) => items.map((entry) => entry.habit.title);

  it('filters by goal, with the habits of its sub-goals, and by no goal', async () => {
    const { filters } = await organize();
    expect(titles(applyFilters(entries, filters, { goal: ['g1'] }))).toEqual(['Walk', 'Swim']);
    expect(titles(applyFilters(entries, filters, { goal: ['none'] }))).toEqual(['Read']);
  });

  it('groups by area first, and by goal with the ones without it last', async () => {
    const { groupings } = await organize();
    expect(groupings[0]?.value).toBe('area');
    expect(groupItems(entries, groupings[0], 'en')[0]?.levels).toHaveLength(2);
    const byGoal = groupings.find(({ value }) => value === 'goal');
    expect(groupItems(entries, byGoal, 'en').map(({ levels }) => levels[0]?.label)).toEqual([
      'Goal g1',
      'No goal',
    ]);
    const byFrequency = groupings.find(({ value }) => value === 'frequency');
    expect(groupItems(entries, byFrequency, 'en').map(({ key }) => key)).toEqual([
      'daily',
      'weekly',
    ]);
  });

  it('puts a habit due on the events of its series apart, never under its frequency', async () => {
    const { filters, groupings } = await organize();
    const [block] = entriesOf(
      [habit('Block', { frequency: 'daily', link_type: 'calendar', follows_calendar: true })],
      branches,
      [],
      [],
    );
    const all = [block!, ...entries];
    const byFrequency = groupings.find(({ value }) => value === 'frequency');
    expect(groupItems(all, byFrequency, 'en').map(({ key }) => key)).toEqual([
      'daily',
      'weekly',
      'byEvent',
    ]);
    expect(titles(applyFilters(all, filters, { frequency: ['byEvent'] }))).toEqual(['Block']);
  });

  it('sorts by name first, and by the newest', async () => {
    const { sorts } = await organize();
    const sorted = (value: string) =>
      titles(
        sortItems(
          entries,
          sorts.find((sort) => sort.value === value),
          (entry) => entry.habit.title,
          'en',
        ),
      );
    expect(sorts[0]?.value).toBe('name');
    expect(sorted('name')).toEqual(['Read', 'Swim', 'Walk']);
    expect(sorted('newest')).toEqual(['Read', 'Swim', 'Walk']);
  });

  it('reads the filters other pages link with', () => {
    expect(
      filtersFromAddress(new URLSearchParams('kind=positive&area=health&category=water&label=')),
    ).toEqual({ area: ['health'], category: ['water'] });
  });
});

describe('useHabitInventory (flow 07)', () => {
  it('asks for every habit at once and joins its goal', async () => {
    const asked: string[] = [];
    server.use(
      http.get(`${base}/habits`, ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json({
          count: 1,
          next: null,
          previous: null,
          results: [habit('a', { goal: 'g1' })],
        });
      }),
      http.get(`${base}/goals`, ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json([goal('g1')]);
      }),
    );
    const { result } = renderHook(() => useHabitInventory('active'), { wrapper });
    await waitFor(() => expect(result.current?.entries[0]?.goal?.title).toBe('Goal g1'));
    expect(asked).toContain('?status=active&page_size=100');
    expect(asked.find((search) => search.includes('approved'))).toBe(
      '?status=active&status=approved&status=failed&status=archived&status=rescheduled',
    );
  });

  it('still lists the habits when the goals fail', async () => {
    server.use(http.get(`${base}/goals`, () => HttpResponse.json({}, { status: 500 })));
    const { result } = renderHook(() => useHabitInventory('active'), { wrapper });
    await waitFor(() => expect(result.current?.entries.length).toBeGreaterThan(0));
    expect(result.current.error).toBeNull();
  });
});
