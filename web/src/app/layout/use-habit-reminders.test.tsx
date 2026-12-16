import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { components } from '@/shared/api/schema.gen';
import { db } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { useHabitReminders } from '@/app/layout/use-habit-reminders';

type S = components['schemas'];

setupMockServer();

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
