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
import { gamificationDb } from '@/mocks/handlers/gamification';
import { setupMockServer } from '@/test/msw';
import {
  isFreezeOffer,
  useApplyFreeze,
  useCoinTransactions,
  useFreezeOffers,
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

const period = (patch: Partial<S['PeriodResult']> = {}): S['PeriodResult'] => ({
  ...structuredClone(gamificationDb.periods[0] as S['PeriodResult']),
  ...patch,
});

beforeEach(async () => {
  await wipeLocalData();
});

describe('streak freeze (R19)', () => {
  it('offers only failed, unprotected periods inside the window', () => {
    const now = Date.now();
    const open = period({ freeze_deadline: new Date(now + 1000).toISOString() });
    expect(isFreezeOffer(open, now)).toBe(true);
    expect(isFreezeOffer({ ...open, met_minimum: true }, now)).toBe(false);
    expect(isFreezeOffer({ ...open, protected_by_freeze: true }, now)).toBe(false);
    expect(isFreezeOffer({ ...open, freeze_deadline: null }, now)).toBe(false);
    expect(isFreezeOffer({ ...open, freeze_deadline: new Date(now - 1).toISOString() }, now)).toBe(
      false,
    );
  });

  it('lists local offers with the habit title, buys a freeze and applies it', async () => {
    const offer = period();
    await db.period_results.put(offer);
    await db.habits.put({
      id: offer.habit,
      title: 'Deep work',
    } as S['Habit']);
    const now = Date.now();
    const { result } = renderHook(
      () => ({
        wallet: useWallet(),
        history: useCoinTransactions(),
        offers: useFreezeOffers(now),
        buy: usePurchaseFreeze(),
        apply: useApplyFreeze(),
      }),
      { wrapper: wrapper() },
    );
    await waitFor(() => expect(result.current.offers).toHaveLength(1));
    expect(result.current.offers?.[0]?.habitTitle).toBe('Deep work');
    await waitFor(() => expect(result.current.wallet.data).toBeDefined());
    gamificationDb.wallet.balance = 250;
    const bought = await result.current.buy.mutateAsync();
    expect(bought.wallet.available_freezes).toBeGreaterThan(0);
    const applied = await result.current.apply.mutateAsync({
      habitId: offer.habit,
      periodStart: offer.period_start,
    });
    expect(applied.period.protected_by_freeze).toBe(true);
    expect((await db.period_results.get(offer.id))?.protected_by_freeze).toBe(true);
    await waitFor(() => expect(result.current.offers).toHaveLength(0));
    await waitFor(() =>
      expect(result.current.history.data?.[0]?.reason).toBe('streak_freeze_purchase'),
    );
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
    expect(nextThreshold(7)).toBe(14);
    expect(nextThreshold(365)).toBeNull();
    expect(milestoneVariant(base, undefined)).toBe('build');
    expect(milestoneVariant(base, { kind: 'negative' } as S['Habit'])).toBe('quit');
    expect(
      milestoneVariant({ ...base, threshold_days: 30 }, {
        kind: 'positive',
        archived_reason: 'auto_consolidated',
      } as S['Habit']),
    ).toBe('consolidated');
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
    expect(first.type).toBe('weekly_report');
    await result.current.read.mutateAsync(first.id);
    await waitFor(() => expect(result.current.unread.data).toHaveLength(1));
    await result.current.readAll.mutateAsync();
  });

  it('maps each notice to its target', () => {
    const notice = (type: AppNotification['type'], payload: Record<string, unknown>) =>
      ({ id: 'n', type, payload, read_at: null, created_at: '' }) as AppNotification;
    expect(noticeTarget(notice('milestone', { habit_id: 'h1' }))).toBe('/habits/h1');
    expect(noticeTarget(notice('habit_consolidated', {}))).toBeNull();
    expect(noticeTarget(notice('weekly_report', { week_start: '2026-11-09' }))).toBe(
      '/report/2026-11-09',
    );
    expect(noticeTarget(notice('weekly_report', {}))).toBeNull();
    expect(noticeTarget(notice('calendar_link_broken', {}))).toBe('/settings/calendar');
    expect(noticeTarget(notice('calendar_sync_error', {}))).toBe('/settings/calendar');
  });
});
