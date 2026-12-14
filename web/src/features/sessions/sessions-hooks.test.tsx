import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useInstallPrompt } from '@/features/settings/use-install-prompt';
import { useWeek } from '@/features/week/use-week';
import { useSyncEngine } from '@/app/layout/use-sync-engine';
import { db, wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { useSessionStore } from '@/features/sessions/session-store';
import { useNow } from '@/features/sessions/use-now';
import { useDeletePreset, useFocusPresets, useSavePreset } from '@/features/sessions/use-presets';
import { useRunningSession } from '@/features/sessions/use-running-session';

setupMockServer();

function wrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

const config = { work_minutes: 25, break_minutes: 5, long_break_minutes: null, cycles: 2 };

beforeEach(async () => {
  await wipeLocalData();
  useSessionStore.setState({ active: null, restored: false });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('session store (R15, R16)', () => {
  it('starts, pauses, resumes, skips the break and ends through the outbox', async () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 10, 9, 14, 0), toFake: ['Date'] });
    const store = useSessionStore.getState();
    const id = await store.start({
      habitId: 'h1',
      habitTitle: 'Deep work',
      config,
      presetId: null,
      eventInstance: null,
    });
    expect((await db.focus_sessions.get(id))?.status).toBe('in_progress');
    vi.setSystemTime(Date.UTC(2026, 10, 9, 14, 10));
    await useSessionStore.getState().pause();
    vi.setSystemTime(Date.UTC(2026, 10, 9, 14, 20));
    await useSessionStore.getState().resume();
    vi.setSystemTime(Date.UTC(2026, 10, 9, 14, 37));
    await useSessionStore.getState().skipBreak();
    expect(useSessionStore.getState().active?.skips).toHaveLength(1);
    const result = await useSessionStore.getState().end();
    expect(result?.status).toBe('interrupted');
    const row = await db.focus_sessions.get(id);
    expect(row).toMatchObject({ status: 'interrupted', source: 'timer', cycles_completed: 1 });
    expect(row?.focused_seconds).toBe(25 * 60);
    expect(useSessionStore.getState().active).toBeNull();
  });

  it('restores the running session after a reload', async () => {
    await useSessionStore.getState().start({
      habitId: 'h1',
      habitTitle: 'Deep work',
      config,
      presetId: null,
      eventInstance: null,
    });
    useSessionStore.setState({ active: null, restored: false });
    await useSessionStore.getState().restore();
    expect(useSessionStore.getState().active?.habitTitle).toBe('Deep work');
    const { result } = renderHook(() => useRunningSession());
    expect(result.current.state?.phase).toBe('focus');
  });

  it('ticks the render clock only while active', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ active }) => useNow(active), {
      initialProps: { active: true },
    });
    const first = result.current;
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(result.current).toBeGreaterThan(first);
    rerender({ active: false });
  });
});

describe('preset, week and install hooks', () => {
  it('lists, saves and deletes focus presets', async () => {
    const { result } = renderHook(
      () => ({ list: useFocusPresets(), save: useSavePreset(), remove: useDeletePreset() }),
      { wrapper: wrapper() },
    );
    await waitFor(() => expect(result.current.list.data?.length).toBeGreaterThan(0));
    await result.current.save.mutateAsync({
      body: {
        name: 'Profundo',
        work_minutes: 50,
        break_minutes: 10,
        cycles: 2,
        long_break_minutes: null,
      },
    });
    await result.current.save.mutateAsync({
      id: 'p1',
      body: {
        name: 'Edit',
        work_minutes: 40,
        break_minutes: 10,
        cycles: 2,
        long_break_minutes: null,
      },
    });
    await result.current.remove.mutateAsync('p1');
  });

  it('reads the week view', async () => {
    const { result } = renderHook(() => useWeek('2026-11-09'), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.data?.week.number).toBe(46));
  });

  it('captures the install prompt', async () => {
    const { result } = renderHook(() => useInstallPrompt());
    expect(result.current.canPrompt).toBe(false);
    const event = Object.assign(new Event('beforeinstallprompt'), {
      prompt: vi.fn(() => Promise.resolve()),
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    });
    act(() => {
      window.dispatchEvent(event);
    });
    expect(result.current.canPrompt).toBe(true);
    await act(() => result.current.prompt());
    expect(event.prompt).toHaveBeenCalled();
    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    expect(result.current.installed).toBe(true);
  });

  it('starts the sync engine for the signed-in account and wipes another owner', async () => {
    await db.sync_state.put({ key: 'owner_user_id', value: 'someone-else' });
    await db.habit_logs.put({
      id: 'x',
      habit: 'h',
      local_date: '2026-11-09',
      value: 1,
      checkin_index: null,
      negative_status: null,
      source: 'quick',
      note: null,
      client_created_at: '',
      is_deleted: false,
      created_at: '',
      updated_at: '',
    });
    const { unmount } = renderHook(() => useSyncEngine(), { wrapper: wrapper() });
    await waitFor(async () =>
      expect((await db.sync_state.get('owner_user_id'))?.value).not.toBe('someone-else'),
    );
    expect(await db.habit_logs.get('x')).toBeUndefined();
    unmount();
  });
});
