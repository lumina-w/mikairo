import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EVENT_DAYS_KEY } from '@/features/notifications/local-notifications';
import { MISSED_DISMISSED_KEY, MissedReminders } from '@/features/today/missed-reminders';
import { example } from '@/mocks/examples';
import type { components } from '@/shared/api/schema.gen';
import { db } from '@/shared/offline/db';
import { renderUi } from '@/test/render';

type S = components['schemas'];

const ZONE = 'America/Bogota';
const base = example<S['Today']>('getToday').habits[0]!;

function todayHabit(id: string, title: string, logs = 0): S['TodayHabit'] {
  return {
    ...base,
    habit: { ...base.habit, id, title },
    today: { ...base.today, logs_count: logs },
  };
}

async function seed() {
  await db.habits.bulkPut([
    { id: 'h1', title: 'Leer', status: 'active', frequency: 'daily', schedule_days: null },
    { id: 'h2', title: 'Meditar', status: 'active', frequency: 'daily', schedule_days: null },
  ] as S['Habit'][]);
  await db.reminders.bulkPut([
    { id: 'r1', habit: 'h1', local_time: '07:00', days: null, enabled: true },
    { id: 'r2', habit: 'h2', local_time: '07:30', days: null, enabled: true },
  ] as S['Reminder'][]);
}

function stubPermission(permission: NotificationPermission) {
  vi.stubGlobal(
    'Notification',
    Object.assign(function () {}, { permission }),
  );
}

describe('missed reminders summary on Today', () => {
  beforeEach(async () => {
    // Monday 16-11-2026 08:00 in Bogota: both reminders are past their 10 minute window.
    vi.useFakeTimers({ now: new Date('2026-11-16T13:00:00Z'), toFake: ['Date'] });
    await seed();
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    await Promise.all([db.habits.clear(), db.reminders.clear(), db.ui_state.clear()]);
  });

  it('names the habits whose reminders never fired and opens the first one to log', async () => {
    stubPermission('granted');
    const onLog = vi.fn();
    const habits = [todayHabit('h1', 'Leer'), todayHabit('h2', 'Meditar')];
    const { user } = renderUi(<MissedReminders habits={habits} timeZone={ZONE} onLog={onLog} />);
    expect(
      await screen.findByText('Mientras no estabas: 2 recordatorios de hoy'),
    ).toBeInTheDocument();
    expect(screen.getByText('Leer y Meditar')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Registrar ahora' }));
    expect(onLog).toHaveBeenCalledWith(habits[0]);
  });

  it('leaves out the reminders already shown and the habits already logged', async () => {
    stubPermission('granted');
    await db.ui_state.put({
      key: 'alert:reminders_shown',
      value: { date: '2026-11-16', keys: ['2026-11-16:r1'] },
    });
    const habits = [todayHabit('h1', 'Leer'), todayHabit('h2', 'Meditar', 1)];
    const { container } = renderUi(
      <MissedReminders habits={habits} timeZone={ZONE} onLog={vi.fn()} />,
    );
    await waitFor(async () => expect(await db.ui_state.count()).toBe(1));
    expect(container).toBeEmptyDOMElement();
  });

  it('names a calendar habit only on a day its series has an event', async () => {
    stubPermission('granted');
    await db.habits.update('h1', {
      follows_calendar: true,
      calendar_series: 's1',
      calendar_link_broken: false,
    });
    const habits = [todayHabit('h1', 'Leer'), todayHabit('h2', 'Meditar')];
    renderUi(<MissedReminders habits={habits} timeZone={ZONE} onLog={vi.fn()} />);
    expect(await screen.findByText('Meditar')).toBeInTheDocument();

    const range = { from: '2026-11-16', to: '2027-01-14' };
    await db.ui_state.put({
      key: EVENT_DAYS_KEY,
      value: { ...range, series: { s1: ['2026-11-16'] } },
    });
    expect(await screen.findByText('Leer y Meditar')).toBeInTheDocument();

    await db.ui_state.put({
      key: EVENT_DAYS_KEY,
      value: { ...range, series: { s1: ['2026-11-17'] } },
    });
    expect(await screen.findByText('Meditar')).toBeInTheDocument();
  });

  it('stays hidden for the day once dismissed, and without notification permission', async () => {
    stubPermission('granted');
    const habits = [todayHabit('h1', 'Leer')];
    const { user } = renderUi(<MissedReminders habits={habits} timeZone={ZONE} onLog={vi.fn()} />);
    await user.click(await screen.findByRole('button', { name: 'Descartar' }));
    await waitFor(async () =>
      expect((await db.ui_state.get(MISSED_DISMISSED_KEY))?.value).toBe('2026-11-16'),
    );
    await waitFor(() => expect(screen.queryByText(/Mientras no estabas/)).not.toBeInTheDocument());

    await db.ui_state.clear();
    vi.unstubAllGlobals();
    stubPermission('denied');
    const other = renderUi(<MissedReminders habits={habits} timeZone={ZONE} onLog={vi.fn()} />);
    await waitFor(async () => expect(await db.reminders.count()).toBe(2));
    expect(other.container).toBeEmptyDOMElement();
  });
});
