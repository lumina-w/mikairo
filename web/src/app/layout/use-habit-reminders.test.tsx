import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { http } from '@/mocks/http';
import type { components } from '@/shared/api/schema.gen';
import { db } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { useHabitReminders } from '@/app/layout/use-habit-reminders';
import { EVENT_DAYS_KEY } from '@/features/notifications/local-notifications';

type S = components['schemas'];

const server = setupMockServer();

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function stubNotifications(permission: NotificationPermission) {
  const shown = vi.fn();
  const NotificationStub = Object.assign(
    function (this: unknown, title: string, options: NotificationOptions) {
      shown(title, options.body);
    },
    { permission },
  );
  vi.stubGlobal('Notification', NotificationStub);
  return shown;
}

async function seed() {
  await db.habits.put({
    id: 'h1',
    title: 'Leer',
    status: 'active',
    frequency: 'daily',
    schedule_days: null,
  } as S['Habit']);
  await db.reminders.put({
    id: 'r1',
    habit: 'h1',
    local_time: '07:30',
    days: null,
    enabled: true,
  } as S['Reminder']);
}

describe('useHabitReminders (MVP item 3)', () => {
  afterEach(async () => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    await Promise.all([db.habits.clear(), db.reminders.clear(), db.ui_state.clear()]);
  });

  it('shows a due reminder once per device, in the account timezone', async () => {
    // 07:31 in Bogota, the timezone of the mocked account.
    vi.useFakeTimers({ now: new Date('2026-11-16T12:31:00Z'), toFake: ['Date'] });
    const shown = stubNotifications('granted');
    await seed();
    const first = renderHook(() => useHabitReminders(), { wrapper });
    await waitFor(() =>
      expect(shown).toHaveBeenCalledWith('Leer', 'Es hora de registrar tu hábito.'),
    );
    await waitFor(async () =>
      expect((await db.ui_state.get('alert:reminders_shown'))?.value).toEqual({
        date: '2026-11-16',
        keys: ['2026-11-16:r1'],
      }),
    );
    first.unmount();

    renderHook(() => useHabitReminders(), { wrapper });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(shown).toHaveBeenCalledTimes(1);
  });

  describe('of a calendar habit (R14)', () => {
    async function seedFollower() {
      await seed();
      await db.habits.update('h1', {
        follows_calendar: true,
        calendar_series: 's1',
        calendar_link_broken: false,
      });
    }
    const knownDays = (days: string[]) =>
      db.ui_state.put({
        key: EVENT_DAYS_KEY,
        value: { from: '2026-11-14', to: '2026-12-31', series: { s1: days } },
      });

    it('reads the days with an event, keeps them on the device and rings today', async () => {
      vi.useFakeTimers({ now: new Date('2026-11-16T12:31:00Z'), toFake: ['Date'] });
      server.use(
        http.get('/calendar/events', () =>
          HttpResponse.json([
            {
              id: 'e1',
              series: 's1',
              title: 'Lectura',
              start_at: '2026-11-16T20:00:00Z',
              end_at: '2026-11-16T21:00:00Z',
              is_all_day: false,
              status: 'confirmed',
              linked_habits: ['h1'],
            },
          ]),
        ),
      );
      const shown = stubNotifications('granted');
      await seedFollower();
      renderHook(() => useHabitReminders(), { wrapper });
      await waitFor(() => expect(shown).toHaveBeenCalledTimes(1));
      expect((await db.ui_state.get(EVENT_DAYS_KEY))?.value).toEqual({
        from: '2026-11-16',
        to: '2027-01-14',
        series: { s1: ['2026-11-16'] },
      });
    });

    it.each([
      ['rings offline on a day it knows', ['2026-11-16'], 1],
      ['stays silent offline on a day without an event', ['2026-11-17'], 0],
    ])('%s', async (_name, days, times) => {
      vi.useFakeTimers({ now: new Date('2026-11-16T12:31:00Z'), toFake: ['Date'] });
      const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
      const shown = stubNotifications('granted');
      await seedFollower();
      await knownDays(days);
      renderHook(() => useHabitReminders(), { wrapper });
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(shown).toHaveBeenCalledTimes(times);
      online.mockRestore();
    });
  });

  it('shows nothing without the notification permission', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-16T12:31:00Z'), toFake: ['Date'] });
    const shown = stubNotifications('default');
    await seed();
    renderHook(() => useHabitReminders(), { wrapper });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(shown).not.toHaveBeenCalled();
    expect(await db.ui_state.get('alert:reminders_shown')).toBeUndefined();
  });
});
