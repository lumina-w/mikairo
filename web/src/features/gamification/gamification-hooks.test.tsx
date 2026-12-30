import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  noticeTarget,
  useNotifications,
  useReadAllNotifications,
  useReadNotification,
  type AppNotification,
} from '@/features/notifications/use-notifications';
import type { components } from '@/shared/api/schema.gen';
import { db, wipeLocalData } from '@/shared/offline/db';
import { example } from '@/mocks/examples';
import { gamificationDb } from '@/mocks/handlers/gamification';
import { setupMockServer } from '@/test/msw';
import {
  useApplyFreeze,
  useCoinTransactions,
  useFreezeDay,
  useProtectedDays,
  usePurchaseFreeze,
} from '@/features/gamification/use-gamification';
import {
  milestoneVariant,
  nextThreshold,
  useMilestoneQueue,
} from '@/features/gamification/use-milestones';
import { useWallet } from '@/features/gamification/use-wallet';

type S = components['schemas'];

setupMockServer();

function wrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

beforeEach(async () => {
  await wipeLocalData();
});

describe('streak freeze (R19)', () => {
  it('buys a freeze, protects today with it and reads both answers again', async () => {
    const { result } = renderHook(
      () => ({
        wallet: useWallet(),
        history: useCoinTransactions({ page: 1 }),
        day: useFreezeDay(),
        buy: usePurchaseFreeze(),
        apply: useApplyFreeze(),
      }),
      { wrapper: wrapper() },
    );
    await waitFor(() => expect(result.current.day.data?.habits).toHaveLength(2));
    const day = result.current.day.data as S['StreakFreezeDay'];
    const open = day.habits.find((option) => option.can_protect) as S['StreakFreezeOption'];
    await waitFor(() => expect(result.current.wallet.data).toBeDefined());
    gamificationDb.wallet.balance = 250;
    const bought = await result.current.buy.mutateAsync();
    expect(bought.wallet.available_freezes).toBeGreaterThan(0);
    await waitFor(() =>
      expect(result.current.history.data?.results[0]?.reason).toBe('freeze_purchase'),
    );
    await expect(
      result.current.apply.mutateAsync({ habitId: open.habit, periodStart: '2026-01-01' }),
    ).rejects.toMatchObject({ code: 'freeze_not_today' });
    await result.current.apply.mutateAsync({ habitId: open.habit, periodStart: day.date });
    await waitFor(() =>
      expect(
        result.current.day.data?.habits.find((option) => option.habit === open.habit),
      ).toMatchObject({ can_protect: false, reason: 'period_already_protected' }),
    );
  });

  it('lists the latest protected days with the habit title', async () => {
    const found = example<{ results: S['PeriodResult'][] }>('getHabitHistory').results[0];
    const row = found as S['PeriodResult'];
    await db.habits.put({ id: row.habit, title: 'Deep work' } as S['Habit']);
    await db.period_results.bulkPut([
      { ...row, id: 'a', period_start: '2026-12-01', protected_by_freeze: true },
      { ...row, id: 'b', period_start: '2026-12-09', protected_by_freeze: true },
      { ...row, id: 'c', period_start: '2026-12-10', protected_by_freeze: false },
    ]);
    const { result } = renderHook(() => useProtectedDays(5), { wrapper: wrapper() });
    await waitFor(() => expect(result.current).toHaveLength(2));
    expect(result.current?.[0]).toMatchObject({
      habitTitle: 'Deep work',
      period: { period_start: '2026-12-09' },
    });
  });

  it('refuses a purchase at the maximum of available freezes without charging', async () => {
    const wallet = gamificationDb.wallet;
    wallet.balance = 1000;
    wallet.available_freezes = wallet.streak_freeze_max_available;
    const { result } = renderHook(() => usePurchaseFreeze(), { wrapper: wrapper() });
    await expect(result.current.mutateAsync()).rejects.toMatchObject({
      code: 'freeze_limit_reached',
    });
    expect(wallet).toMatchObject({ balance: 1000, available_freezes: 3 });
    wallet.available_freezes = 1;
  });

  it('rejects a purchase without enough coins', async () => {
    gamificationDb.wallet.balance = 0;
    const { result } = renderHook(() => usePurchaseFreeze(), { wrapper: wrapper() });
    await expect(result.current.mutateAsync()).rejects.toMatchObject({
      code: 'insufficient_coins',
    });
  });
});

describe('milestones (R8, R9)', () => {
  const base = gamificationDb.milestones[0] as S['Milestone'];

  it('computes the next threshold and the variant', () => {
    expect(nextThreshold('days', 7)).toBe(14);
    expect(nextThreshold('days', 365)).toBeNull();
    expect(nextThreshold('weeks', 4)).toBe(12);
    expect(nextThreshold('months', 12)).toBeNull();
    expect(milestoneVariant(base, undefined)).toBe('build');
    expect(milestoneVariant(base, { kind: 'negative' } as S['Habit'])).toBe('quit');
  });

  it('queues unseen milestones from the server and marks them seen', async () => {
    const { result } = renderHook(() => useMilestoneQueue(true), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.queue).toHaveLength(1));
    expect(result.current.queue[0]?.nextDays).toBe(14);
    result.current.markSeen(base.id);
    await waitFor(() => expect(result.current.queue).toHaveLength(0));
    await waitFor(() => expect(gamificationDb.milestones[0]?.seen_at).not.toBeNull());
  });
});

describe('notifications', () => {
  it('lists notices, reads one and reads all', async () => {
    const { result } = renderHook(
      () => ({
        unread: useNotifications({ unread: true }),
        read: useReadNotification(),
        readAll: useReadAllNotifications(),
      }),
      { wrapper: wrapper() },
    );
    await waitFor(() => expect(result.current.unread.data).toHaveLength(2));
    const first = result.current.unread.data?.[0] as AppNotification;
    expect(first.type).toBe('report_ready');
    await result.current.read.mutateAsync(first.id);
    await waitFor(() => expect(result.current.unread.data).toHaveLength(1));
    await result.current.readAll.mutateAsync();
  });

  it('maps each notice to its target', () => {
    const notice = (type: AppNotification['type'], payload: Record<string, unknown>) =>
      ({ id: 'n', type, payload, read_at: null, created_at: '' }) as AppNotification;
    expect(noticeTarget(notice('milestone', { habit_id: 'h1' }))).toBe('/habits/h1');
    expect(
      noticeTarget(notice('report_ready', { horizon: 'month', period_start: '2026-11-01' })),
    ).toBe('/reports/month/2026-11-01');
    expect(noticeTarget(notice('report_ready', {}))).toBeNull();
    expect(noticeTarget(notice('calendar_link_broken', {}))).toBe('/settings/calendar');
    expect(noticeTarget(notice('calendar_sync_error', {}))).toBe('/settings/calendar');
  });
});
