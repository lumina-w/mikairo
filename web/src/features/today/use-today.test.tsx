import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { components } from '@/shared/api/schema.gen';
import { queryKeys } from '@/shared/api/query-keys';
import { db, wipeLocalData } from '@/shared/offline/db';
import { writeLocal } from '@/shared/offline/outbox';
import {
  estimateDayState,
  type Today,
  useLocalLogs,
  useLogActions,
  usePendingHabits,
  writeQuantityLog,
} from '@/features/today/use-today';

type HabitLog = components['schemas']['HabitLog'];

const DATE = '2026-11-16';
const WATER = 'water';

function wrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { Wrapper, client };
}

/** A log already pulled from the server (no outbox entry). */
function pulled(
  id: string,
  value: number,
  createdAt: string,
  patch: Partial<HabitLog> = {},
): HabitLog {
  return {
    id,
    habit: WATER,
    local_date: DATE,
    value,
    extra_value: null,
    moment: null,
    source: 'manual',
    note: null,
    client_created_at: createdAt,
    is_deleted: false,
    created_at: createdAt,
    updated_at: createdAt,
    ...patch,
  };
}

async function seed(...logs: HabitLog[]) {
  await db.habit_logs.bulkPut(logs);
  return logs;
}

beforeEach(async () => {
  await wipeLocalData();
});

describe('writeQuantityLog (optimistic quantity logging)', () => {
  it('adds a new local log through the outbox', async () => {
    expect(await writeQuantityLog(WATER, DATE, 250, [])).toBe(250);
    const [log] = await db.habit_logs.toArray();
    expect(log).toMatchObject({ habit: WATER, local_date: DATE, value: 250, is_deleted: false });
    expect(await db.outbox.where('entity').equals('habit_log').count()).toBe(1);
  });

  it('removes from the newest logs first, deleting whole logs and trimming the last one', async () => {
    const logs = await seed(
      pulled('oldest', 300, '2026-11-16T08:00:00Z'),
      pulled('middle', 500, '2026-11-16T09:00:00Z'),
      pulled('newest', 200, '2026-11-16T10:00:00Z'),
    );
    expect(await writeQuantityLog(WATER, DATE, -400, logs)).toBe(-400);
    expect((await db.habit_logs.get('newest'))?.is_deleted).toBe(true);
    expect((await db.habit_logs.get('middle'))?.value).toBe(300);
    expect((await db.habit_logs.get('oldest'))?.value).toBe(300);
    const ops = (await db.outbox.toArray()).map((entry) => [entry.id, entry.op]);
    expect(ops).toEqual(
      expect.arrayContaining([
        ['newest', 'delete'],
        ['middle', 'upsert'],
      ]),
    );
    expect(ops).toHaveLength(2);
  });

  it('never removes below zero and ignores logs of other habits, days or without value', async () => {
    const logs = await seed(
      pulled('mine', 100, '2026-11-16T08:00:00Z'),
      pulled('empty', 0, '2026-11-16T09:00:00Z'),
      pulled('other-habit', 900, '2026-11-16T09:00:00Z', { habit: 'reading' }),
      pulled('other-day', 900, '2026-11-15T09:00:00Z', { local_date: '2026-11-15' }),
    );
    expect(await writeQuantityLog(WATER, DATE, -250, logs)).toBe(-100);
    expect((await db.habit_logs.get('mine'))?.is_deleted).toBe(true);
    expect((await db.habit_logs.get('other-habit'))?.is_deleted).toBe(false);
    expect((await db.habit_logs.get('other-day'))?.is_deleted).toBe(false);
    expect(await db.outbox.count()).toBe(1);
  });
});

describe('local Today hooks', () => {
  it('lists the live logs of a day without deleted ones, and none without a day', async () => {
    await seed(
      pulled('kept', 100, '2026-11-16T08:00:00Z'),
      pulled('deleted', 100, '2026-11-16T09:00:00Z', { is_deleted: true }),
      pulled('yesterday', 100, '2026-11-15T09:00:00Z', { local_date: '2026-11-15' }),
    );
    const { Wrapper } = wrapper();
    const day = renderHook(() => useLocalLogs(DATE), { wrapper: Wrapper });
    await waitFor(() => expect(day.result.current.map((log) => log.id)).toEqual(['kept']));
    const none = renderHook(() => useLocalLogs(undefined), { wrapper: Wrapper });
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(none.result.current).toEqual([]);
  });

  it('reports the habits with logs waiting to sync, including new ones as they are written', async () => {
    await seed(pulled('synced', 100, '2026-11-16T08:00:00Z', { habit: 'reading' }));
    const { Wrapper } = wrapper();
    const { result } = renderHook(() => usePendingHabits(), { wrapper: Wrapper });
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(result.current.size).toBe(0);

    await act(() => writeQuantityLog(WATER, DATE, 100, []));
    await waitFor(() => expect([...result.current]).toEqual([WATER]));

    // A pending delete carries only the id, so it names no habit.
    await act(() => writeLocal('habit_log', 'delete', { id: 'synced', updated_at: '' }));
    await waitFor(async () => expect(await db.outbox.count()).toBe(2));
    expect([...result.current]).toEqual([WATER]);
  });
});

describe('useLogActions', () => {
  function todayWith(total: number, periodTotal: number, minimum: number, target: number): Today {
    return {
      date: DATE,
      habits: [
        {
          habit: { id: WATER },
          today: { total_value: total, logs_count: total > 0 ? 1 : 0 },
          period: {
            total_value: periodTotal,
            minimum,
            target,
            met_minimum: false,
            met_target: false,
          },
        },
      ],
    } as unknown as Today;
  }

  it('does nothing until the day is known', async () => {
    const { Wrapper, client } = wrapper();
    client.setQueryData(queryKeys.views.today(), todayWith(0, 0, 1, 2));
    const { result } = renderHook(() => useLogActions(undefined), { wrapper: Wrapper });
    const item = client.getQueryData<Today>(queryKeys.views.today())!.habits[0]!;
    await act(() => result.current.logQuantity(item, 1));
    expect(await db.habit_logs.count()).toBe(0);
    expect(client.getQueryData<Today>(queryKeys.views.today())?.habits[0]?.today.total_value).toBe(
      0,
    );
  });

  it('keeps the server met flags of a period without minimum or target', async () => {
    const { Wrapper, client } = wrapper();
    client.setQueryData(queryKeys.views.today(), {
      ...todayWith(0, 0, 0, 0),
      habits: [
        {
          ...todayWith(0, 0, 0, 0).habits[0]!,
          period: { total_value: 0, minimum: 0, target: 0, met_minimum: true, met_target: false },
        },
      ],
    });
    const { result } = renderHook(() => useLogActions(DATE), { wrapper: Wrapper });
    const item = () => client.getQueryData<Today>(queryKeys.views.today())!.habits[0]!;
    await act(() => result.current.logQuantity(item(), 3));
    expect(item().today).toMatchObject({ total_value: 3, logs_count: 1 });
    expect(item().period).toMatchObject({ total_value: 3, met_minimum: true, met_target: false });
  });

  it('patches only a cached Today view', async () => {
    const { Wrapper, client } = wrapper();
    const { result } = renderHook(() => useLogActions(DATE), { wrapper: Wrapper });
    const item = todayWith(0, 0, 1, 2).habits[0]!;
    await act(() => result.current.logQuantity(item, 1));
    expect(client.getQueryData(queryKeys.views.today())).toBeUndefined();
    expect(await db.habit_logs.count()).toBe(1);
  });
});

describe('estimateDayState (R3, after a local log)', () => {
  const item = (patch: Partial<Today['habits'][number]['habit']>, dayState: 'failed' | null) =>
    ({
      habit: { unit: 'milliliters', kind: 'positive', ...patch },
      period: { horizon: 'day', minimum: 1500, target: 2000 },
      today: { day_state: dayState },
    }) as unknown as Today['habits'][number];

  it('judges a daily habit against its minimum and target', () => {
    const water = item({}, 'failed');
    expect(estimateDayState(water, 1000)).toBe('failed');
    expect(estimateDayState(water, 1500)).toBe('minimum');
    expect(estimateDayState(water, 1800)).toBe('partial');
    expect(estimateDayState(water, 2000)).toBe('target');
  });

  it('marks a yes or no habit done with one log', () => {
    expect(estimateDayState(item({ unit: 'yes_no' }, 'failed'), 1)).toBe('target');
    expect(estimateDayState(item({ unit: 'yes_no' }, 'failed'), 0)).toBe('failed');
  });

  it('keeps no state on a day that is not a due day of a day-specific form', () => {
    expect(estimateDayState(item({}, null), 2000)).toBeNull();
  });
});
