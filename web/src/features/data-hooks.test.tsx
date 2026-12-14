import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  useLogin,
  useLogout,
  usePasswordRequest,
  usePasswordReset,
  useResendVerification,
  useSignup,
  useVerifyEmail,
  checkResetKey,
} from '@/features/auth/use-auth';
import {
  useCategories,
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
} from '@/features/categories/use-categories';
import {
  nextMilestone,
  useHabitHistory,
  useHabitLogs,
  useHabitSessions,
  useHabitStats,
} from '@/features/habits/use-habit-detail';
import {
  useArchiveHabit,
  useCreateHabit,
  useDeleteHabit,
  useHabit,
  useHabits,
  useUpdateHabit,
} from '@/features/habits/use-habits';
import { useReminders, useSaveReminders } from '@/features/habits/use-reminders';
import { checkCsvFile, useConfirmImport, useUploadImport } from '@/features/imports/use-imports';
import {
  useCalendarIntegration,
  useCalendarSeries,
  useCalendarSources,
  useDisconnectGoogleCalendar,
  useSyncCalendar,
  useUpdateCalendarSource,
} from '@/features/integrations/use-calendar';
import { useLogActions, useToday } from '@/features/today/use-today';
import { mockSession } from '@/mocks/state';
import { db, wipeLocalData } from '@/shared/offline/db';
import { startSyncEngine } from '@/shared/offline/sync-engine';
import { setupMockServer } from '@/test/msw';

setupMockServer();

function wrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { Wrapper, client };
}

beforeEach(async () => {
  await wipeLocalData();
  mockSession.signedIn = true;
});

describe('auth hooks (allauth)', () => {
  it('signs in, reports pending verification and signs out wiping local data', async () => {
    const { Wrapper } = wrapper();
    const { result } = renderHook(
      () => ({
        login: useLogin(),
        logout: useLogout(),
        signup: useSignup(),
        resend: useResendVerification(),
        verify: useVerifyEmail(),
      }),
      { wrapper: Wrapper },
    );
    const ok = await result.current.login.mutateAsync({ email: 'ana@example.com', password: 'x' });
    expect(ok.authenticated).toBe(true);
    const pending = await result.current.login.mutateAsync({
      email: 'unverified@example.com',
      password: 'x',
    });
    expect(pending.pendingFlow).toBe('verify_email');
    await expect(
      result.current.login.mutateAsync({ email: 'a@b.co', password: 'wrong' }),
    ).rejects.toMatchObject({ code: 'email_password_mismatch' });
    const signup = await result.current.signup.mutateAsync({
      display_name: 'Ana',
      email: 'a@b.co',
      password: 'habitos2026',
      terms: true,
      sensitive_data_consent: true,
    });
    expect(signup.pendingFlow).toBe('verify_email');
    await result.current.resend.mutateAsync();
    expect((await result.current.verify.mutateAsync('good')).authenticated).toBe(true);
    await db.sync_state.put({ key: 'cursor', value: 'x' });
    await result.current.logout.mutateAsync();
    expect(await db.sync_state.count()).toBe(0);
  });

  it('requests and resets a password, rejecting expired keys', async () => {
    const { Wrapper } = wrapper();
    const { result } = renderHook(
      () => ({ request: usePasswordRequest(), reset: usePasswordReset() }),
      { wrapper: Wrapper },
    );
    await result.current.request.mutateAsync('a@b.co');
    await expect(checkResetKey('expired')).rejects.toMatchObject({ status: 400 });
    expect((await checkResetKey('good')).status).toBe(200);
    await expect(
      result.current.reset.mutateAsync({ key: 'expired', password: 'x' }),
    ).rejects.toBeDefined();
  });
});

describe('category and habit hooks', () => {
  it('creates, updates and deletes categories', async () => {
    const { Wrapper } = wrapper();
    const { result } = renderHook(
      () => ({
        list: useCategories(),
        create: useCreateCategory(),
        update: useUpdateCategory(),
        remove: useDeleteCategory(),
      }),
      { wrapper: Wrapper },
    );
    await waitFor(() => expect(result.current.list.data).toBeDefined());
    const created = await result.current.create.mutateAsync({ name: 'Test hooks', color: 'blue' });
    const updated = await result.current.update.mutateAsync({
      id: created.id,
      body: { name: 'Renamed' },
    });
    expect(updated.name).toBe('Renamed');
    await result.current.remove.mutateAsync({ id: created.id });
    await expect(
      result.current.create.mutateAsync({ name: 'Health', color: 'teal' }),
    ).rejects.toMatchObject({ code: 'duplicate_name' });
  });

  it('creates, edits, archives and deletes a habit with reminders', async () => {
    const { Wrapper } = wrapper();
    const { result } = renderHook(
      () => ({
        list: useHabits({ status: 'active' }),
        create: useCreateHabit(),
        update: useUpdateHabit(),
        archive: useArchiveHabit(),
        remove: useDeleteHabit(),
        save: useSaveReminders(),
      }),
      { wrapper: Wrapper },
    );
    const habit = await result.current.create.mutateAsync({
      kind: 'positive',
      title: 'Hook habit',
      link_type: 'free',
      frequency: 'daily',
      unit: 'times',
      minimum: 1,
      keep_logging: true,
    });
    expect(
      (await result.current.update.mutateAsync({ id: habit.id, body: { title: 'Edited' } })).title,
    ).toBe('Edited');
    expect((await result.current.archive.mutateAsync({ id: habit.id, archive: true })).status).toBe(
      'archived',
    );
    expect(
      (await result.current.archive.mutateAsync({ id: habit.id, archive: false })).status,
    ).toBe('active');
    await result.current.save(
      habit.id,
      [
        {
          id: 'r1',
          habit: habit.id,
          local_time: '07:00:00',
          days: null,
          enabled: true,
          created_at: '',
          updated_at: '',
        },
      ],
      ['08:00'],
    );
    await result.current.remove.mutateAsync(habit.id);
    await waitFor(() => expect(result.current.list.data).toBeDefined());
  });

  it('reads one habit, its reminders, stats, history, logs and sessions', async () => {
    const id = '3f2e1d0c-9b8a-4765-8432-10fedcba9876';
    const { Wrapper } = wrapper();
    const { result } = renderHook(
      () => ({
        habit: useHabit(id),
        reminders: useReminders(id),
        stats: useHabitStats(id, 'quarter'),
        history: useHabitHistory(id, '2026-05-01', '2026-11-09'),
        logs: useHabitLogs(id, '2026-11-01', '2026-11-09'),
        sessions: useHabitSessions(id, '2026-11-01', '2026-11-09', true),
      }),
      { wrapper: Wrapper },
    );
    await waitFor(() => {
      expect(result.current.habit.data?.id).toBe(id);
      expect(result.current.reminders.data).toBeDefined();
      expect(result.current.stats.data).toBeDefined();
      expect(result.current.history.data).toBeDefined();
      expect(result.current.logs.data).toBeDefined();
      expect(result.current.sessions.data).toBeDefined();
    });
    expect(nextMilestone(6)).toBe(7);
    expect(nextMilestone(1000)).toBeNull();
  });
});

describe('imports and calendar hooks', () => {
  it('checks files on the client and uploads and confirms an import', async () => {
    expect(checkCsvFile(new File(['a'], 'h.csv', { type: 'text/csv' }))).toBeNull();
    expect(checkCsvFile(new File(['a'], 'h.txt', { type: 'text/plain' }))).toBe('notCsv');
    expect(
      checkCsvFile(new File([new Uint8Array(1024 * 1024 + 1)], 'h.csv', { type: 'text/csv' })),
    ).toBe('tooLarge');
    const { Wrapper } = wrapper();
    const { result } = renderHook(
      () => ({ upload: useUploadImport(), confirm: useConfirmImport() }),
      { wrapper: Wrapper },
    );
    const job = await result.current.upload.mutateAsync(
      new File(['title\n'], 'h.csv', { type: 'text/csv' }),
    );
    expect(job.status).toBe('validated');
    await result.current.confirm.mutateAsync({ id: job.id, mode: 'valid_only' });
  });

  it('reads the calendar connection, sources and series and runs its actions', async () => {
    const { Wrapper } = wrapper();
    const { result } = renderHook(
      () => ({
        integration: useCalendarIntegration(),
        sources: useCalendarSources(),
        series: useCalendarSeries(),
        update: useUpdateCalendarSource(),
        sync: useSyncCalendar(),
        disconnect: useDisconnectGoogleCalendar(),
      }),
      { wrapper: Wrapper },
    );
    await waitFor(() => expect(result.current.series.data?.length).toBeGreaterThan(0));
    expect(result.current.integration.data?.connected).toBe(true);
    await result.current.update.mutateAsync({
      id: result.current.sources.data?.[0]?.id ?? '',
      included: false,
    });
    await result.current.sync.mutateAsync();
    await result.current.disconnect.mutateAsync();
  });
});

describe('today logging hooks', () => {
  it('logs, subtracts, toggles check-ins and sets negative days optimistically', async () => {
    const { Wrapper } = wrapper();
    const { result } = renderHook(
      () => {
        const today = useToday();
        return { today, actions: useLogActions(today.data?.date) };
      },
      { wrapper: Wrapper },
    );
    await waitFor(() => expect(result.current.today.data).toBeDefined());
    const water = () => result.current.today.data!.habits[0]!;
    const before = water().today.total_value;
    await act(() => result.current.actions.logQuantity(water(), 1));
    await waitFor(() => expect(water().today.total_value).toBe(before + 1));
    expect(water().period.met_minimum).toBe(true);
    await waitFor(async () => expect(await db.habit_logs.count()).toBe(1));
    await act(() => result.current.actions.logQuantity(water(), -0.5));
    await waitFor(() => expect(water().today.total_value).toBe(before + 0.5));
    await act(() => result.current.actions.toggleCheckin(water(), 1));
    await waitFor(() => expect(water().today.checkins_done).toEqual([1]));
    await act(() => result.current.actions.toggleCheckin(water(), 1));
    await waitFor(() => expect(water().today.checkins_done).toEqual([]));
    await act(() => result.current.actions.setNegative(water(), 'clean'));
    await act(() => result.current.actions.setNegative(water(), 'relapse'));
    await waitFor(() => expect(water().streak.current).toBe(0));
    expect(await db.outbox.count()).toBeGreaterThan(0);
  });

  it('starts and stops the sync engine triggers', async () => {
    const { client } = wrapper();
    const add = vi.spyOn(window, 'addEventListener');
    const stop = startSyncEngine(client);
    expect(add).toHaveBeenCalledWith('online', expect.any(Function));
    stop();
  });
});
