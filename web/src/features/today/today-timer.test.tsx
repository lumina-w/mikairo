import { act, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { useLocation } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { ShellSession } from '@/app/layout/shell-session';
import { ShellStopwatch } from '@/app/layout/shell-stopwatch';
import { useSessionStore } from '@/features/sessions/session-store';
import { addSessionToToday } from '@/features/today/session-in-today';
import { useTimerDialog } from '@/features/today/timer-dialog';
import { TodayPage } from '@/features/today/today-page';
import type { Today, TodayHabit } from '@/features/today/use-today';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import { deviceTimeZone, todayIn } from '@/shared/lib/dates';
import { db, wipeLocalData } from '@/shared/offline/db';
import { onDay } from '@/test/clock';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

type FocusSession = components['schemas']['FocusSession'];
type Habit = components['schemas']['Habit'];

const server = setupMockServer();
const base = example<Today>('getToday');
onDay(base.date);
const first = base.habits[0]!;
const habitLike = (id: string, title: string, patch: Partial<TodayHabit['habit']>): TodayHabit => ({
  ...first,
  habit: { ...first.habit, id, title, unit: 'minutes', serving: null, ...patch },
  // Below the minimum, so its area starts open.
  today: {
    ...first.today,
    total_value: 0,
    logs_count: 0,
    focused_minutes: 0,
    day_state: 'failed',
  },
  period: { ...first.period, total_value: 0 },
});
const read = habitLike('1d6e7f8a-9b0c-4d1e-8f2a-3b4c5d6e7f80', 'Leer', { link_type: 'free' });
const write = habitLike('5b4c3d2e-1f0a-4987-a654-32fedcba9876', 'Escribir', {
  link_type: 'calendar',
});

function Path() {
  return <output data-testid="path">{useLocation().pathname}</output>;
}
const show = () =>
  renderUi(
    <>
      <TodayPage />
      <ShellStopwatch />
      <ShellSession />
      <Path />
    </>,
    { route: '/today' },
  );
const block = {
  ...base.calendar_blocks[0]!,
  instance: 'b1',
  title: 'Bloque de escritura',
  habits: [write.habit.id],
  start_at: new Date(Date.now() - 600_000).toISOString(),
  end_at: new Date(Date.now() + 3_600_000).toISOString(),
  in_progress: true,
};

beforeEach(async () => {
  await wipeLocalData();
  mockSession.signedIn = true;
  useSessionStore.setState({ active: null, restored: true });
  useTimerDialog.setState({ target: null });
  await db.habits.put({
    ...example<Habit>('getHabit'),
    id: read.habit.id,
    title: 'Leer',
    unit: 'minutes',
    serving: null,
  });
  server.use(
    http.get('/today', () =>
      HttpResponse.json({
        ...base,
        date: todayIn('America/Bogota'),
        habits: [read, write],
        calendar_blocks: [block],
      }),
    ),
  );
});

describe('timing from Today (flow 08)', { timeout: 20000 }, () => {
  it('opens the stopwatch of a habit without leaving the page', async () => {
    const { user } = show();
    await user.click(await screen.findByRole('button', { name: /cron[oó]metro.*Leer/i }));
    const dialog = await screen.findByRole('dialog', { name: 'Cronómetro' });
    expect(screen.getByTestId('path')).toHaveTextContent('/today');
    await user.click(within(dialog).getByRole('button', { name: 'Cerrar' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /cron[oó]metro.*Leer/i })).toHaveFocus(),
    );
  });

  it('opens the session of a block without leaving the page', async () => {
    const { user } = show();
    await user.click(
      await screen.findByRole('button', { name: /Empezar enfoque.*Bloque de escritura/ }),
    );
    expect(await screen.findByRole('dialog', { name: 'Escribir' })).toBeInTheDocument();
    expect(await screen.findByText('Paso 1 de 3: Preparar')).toBeInTheDocument();
    expect(screen.getByTestId('path')).toHaveTextContent('/today');
  });

  it('closes one that has not started when the page goes away', async () => {
    const view = show();
    await screen.findByRole('heading', { level: 1, name: 'Hoy' });
    await waitFor(() => expect(screen.getAllByText('Leer').length).toBeGreaterThan(0));
    act(() => useTimerDialog.getState().show({ kind: 'stopwatch', habit: read.habit }));
    view.unmount();
    await waitFor(() => expect(useTimerDialog.getState().target).toBeNull());
  });
});

describe('the time of a session in the cached Today', () => {
  it('adds its minutes to its habit and leaves the others', async () => {
    const client = new QueryClient();
    const now = new Date();
    const day = todayIn(deviceTimeZone(), now);
    const key = [...queryKeys.views.todays(), 'test'];
    client.setQueryData<Today>(key, { ...base, date: day, habits: [read, write] });
    await db.focus_sessions.put({
      id: 's1',
      habit: write.habit.id,
      started_at: now.toISOString(),
      ended_at: now.toISOString(),
      focused_seconds: 1530,
    } as FocusSession);
    await addSessionToToday(client, 's1');
    const [readAfter, writeAfter] = client.getQueryData<Today>(key)!.habits;
    expect(writeAfter!.today).toMatchObject({ total_value: 25, focused_minutes: 25 });
    expect(readAfter!.today.total_value).toBe(0);
  });
});
