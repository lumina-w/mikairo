import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShellSession } from '@/app/layout/shell-session';
import type { Habit } from '@/features/habits/use-habits';
import {
  blockProgress,
  blocksOf,
  type CalendarEvent,
  isClosed,
  nextBlock,
  startableBlock,
} from '@/features/sessions/session-blocks';
import { useSessionStore } from '@/features/sessions/session-store';
import { sessionWeek } from '@/features/sessions/session-week';
import { SessionsPage } from '@/features/sessions/sessions-page';
import { useFollowBlock } from '@/features/sessions/use-follow-block';
import { useTimerDialog } from '@/features/today/timer-dialog';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { addDaysLocal, todayIn } from '@/shared/lib/dates';
import { db, wipeLocalData } from '@/shared/offline/db';
import { expectNoAxeViolations } from '@/test/axe';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

type FocusSession = components['schemas']['FocusSession'];

const server = setupMockServer();
const MINUTE = 60_000;
const WRITE = 'habit-write';
const STUDY = 'habit-study';
const config = { work_minutes: 25, break_minutes: 5, long_break_minutes: null, cycles: 4 };

function event(id: string, habit: string, start: number, minutes: number): CalendarEvent {
  return {
    id,
    series: `series-${habit}`,
    title: `Bloque ${id}`,
    start_at: new Date(start).toISOString(),
    end_at: new Date(start + minutes * MINUTE).toISOString(),
    is_all_day: false,
    status: 'confirmed',
    linked_habits: [habit],
  };
}

function session(block: string | null, seconds: number, startedAt = Date.now()): FocusSession {
  return {
    id: `session-${String(block)}`,
    habit: WRITE,
    event_instance: block,
    preset: null,
    config,
    started_at: new Date(startedAt).toISOString(),
    ended_at: new Date(startedAt + seconds * 1000).toISOString(),
    focused_seconds: seconds,
    cycles_completed: 1,
    status: 'completed',
    source: 'timer',
    note: null,
    planned_items: 0,
    done_items: 0,
    plan_progress_pct: null,
    is_deleted: false,
    created_at: '',
    updated_at: '',
  };
}

async function addHabit(id: string, title: string, changes: Partial<Habit> = {}) {
  const [base] = example<{ results: Habit[] }>('listHabits').results;
  await db.habits.put({
    ...base!,
    id,
    title,
    link_type: 'calendar',
    status: 'active',
    unit: 'minutes',
    calendar_link_broken: false,
    ...changes,
  });
}

/** The calendar: each request takes the events of its days. */
function calendar(events: CalendarEvent[]) {
  server.use(
    http.get('/calendar/events', ({ query }) =>
      HttpResponse.json(
        events.filter((item) => {
          const day = todayIn('America/Bogota', new Date(item.start_at));
          return day >= (query.get('from') ?? '') && day <= (query.get('to') ?? '');
        }),
      ),
    ),
  );
}

/** Noon of today or of another day, so no block of a test crosses midnight. */
const noon = (days = 0) =>
  Date.parse(`${addDaysLocal(todayIn('America/Bogota'), days)}T12:00:00-05:00`);

const PAST = '/sessions?view=past';

const section = async (name: string) => within(await screen.findByRole('region', { name }));

beforeEach(async () => {
  await wipeLocalData();
  mockSession.signedIn = true;
  useSessionStore.setState({ active: null, restored: true });
});

describe('the blocks of the sessions (R15, R17)', () => {
  const now = Date.UTC(2026, 11, 30, 15, 0);

  it('keeps the timed blocks of the given habits, by start', () => {
    const blocks = blocksOf(
      [
        event('b', WRITE, now, 60),
        event('a', WRITE, now - 60 * MINUTE, 30),
        event('other', 'someone', now, 60),
        { ...event('day', WRITE, now, 60), is_all_day: true },
        { ...event('gone', WRITE, now, 60), status: 'cancelled' },
      ],
      [WRITE],
      now,
    );
    expect(blocks.map((block) => block.instance)).toEqual(['a', 'b']);
    expect(blocks.map((block) => block.in_progress)).toEqual([false, true]);
  });

  it('starts 5 minutes before a block, and names the one in its way', () => {
    const ids = [WRITE, STUDY];
    const at = (events: CalendarEvent[]) => startableBlock(STUDY, blocksOf(events, ids, now), now);
    expect(at([event('s', STUDY, now + 6 * MINUTE, 30)])).toBeUndefined();
    expect(at([event('s', STUDY, now + 5 * MINUTE, 30)])?.start).toBe('open');
    expect(at([event('s', STUDY, now - 30 * MINUTE, 30)])).toBeUndefined();
    expect(
      at([event('w', WRITE, now - 30 * MINUTE, 60), event('s', STUDY, now, 30)]),
    ).toMatchObject({ start: 'clash', clash: 'Bloque w' });
  });

  it('finds the next block and the minutes of each one', () => {
    const events = [
      event('past', WRITE, now - 180 * MINUTE, 60),
      event('worked', WRITE, now - 90 * MINUTE, 60),
      event('live', WRITE, now - 5 * MINUTE, 45),
      event('next', WRITE, now + 60 * MINUTE, 30),
    ];
    const blocks = blocksOf(events, [WRITE], now);
    expect(nextBlock(WRITE, blocks, now)?.instance).toBe('next');
    const sessions = [session('worked', 48 * 60 + 30)];
    expect(blocks.map((block) => blockProgress(block, sessions, now))).toEqual([
      { state: 'missed', focused: 0, planned: 60 },
      { state: 'done', focused: 48, planned: 60 },
      { state: 'live', focused: 0, planned: 45 },
      { state: 'pending', focused: 0, planned: 30 },
    ]);
  });
});

describe('the week of the sessions (R17)', () => {
  const now = Date.UTC(2026, 11, 30, 15, 0);
  const DAY = 24 * 60 * MINUTE;
  const week = (events: CalendarEvent[], sessions: FocusSession[], habitStart = '2026-01-01') =>
    sessionWeek({
      blocks: blocksOf(events, [WRITE, STUDY], now),
      sessions,
      habits: [
        { id: WRITE, start_date: habitStart },
        { id: STUDY, start_date: '2026-01-01' },
      ],
      start: '2026-12-28',
      end: '2027-01-03',
      timeZone: 'America/Bogota',
      now,
    });

  it('counts a block once, and keeps the real time of one worked past its plan', () => {
    const result = week(
      [
        event('a', WRITE, now - DAY, 60),
        event('b', WRITE, now - 2 * DAY, 60),
        event('c', STUDY, now + DAY, 30),
      ],
      [
        session('a', 50 * 60, now - DAY),
        { ...session('a', 40 * 60, now - DAY), id: 'second' },
        { ...session('b', 0, now - 2 * DAY), status: 'in_progress' },
      ],
    );
    expect(result).toMatchObject({
      done: 1,
      missed: 1,
      focusedMinutes: 90,
      scheduledMinutes: 150,
      byHabit: [
        { id: WRITE, focusedMinutes: 90, scheduledMinutes: 120 },
        { id: STUDY, focusedMinutes: 0, scheduledMinutes: 30 },
      ],
      byDay: [
        { id: '2026-12-28', focusedMinutes: 0, scheduledMinutes: 60 },
        { id: '2026-12-29', focusedMinutes: 90, scheduledMinutes: 60 },
        { id: '2026-12-31', focusedMinutes: 0, scheduledMinutes: 30 },
      ],
    });
  });

  it('takes a block whose only session was left without saving as one without a session', () => {
    const left: FocusSession = { ...session('a', 50 * 60, now - DAY), status: 'abandoned' };
    const events = [event('a', WRITE, now - DAY, 60)];
    expect(isClosed(left)).toBe(false);
    expect(blockProgress(blocksOf(events, [WRITE], now)[0]!, [left], now)).toEqual({
      state: 'missed',
      focused: 0,
      planned: 60,
    });
    expect(week(events, [left])).toMatchObject({ done: 0, missed: 1, focusedMinutes: 0 });
  });

  it('leaves out other weeks and the blocks from before the habit', () => {
    const result = week(
      [event('old', WRITE, now - 2 * DAY, 60), event('far', WRITE, now + 9 * DAY, 60)],
      [session('far', 600, now - 9 * DAY)],
      '2026-12-30',
    );
    expect(result).toMatchObject({ blocks: [], done: 0, missed: 0, byHabit: [], byDay: [] });
  });
});

describe('the Sessions page (flow 16)', { timeout: 20000 }, () => {
  const startOf = (block: string) => `Iniciar sesión: Bloque ${block}`;

  it('shows the week, the block of today and the next one, each with its button', async () => {
    await addHabit(WRITE, 'Escribir');
    await addHabit(STUDY, 'Estudiar');
    calendar([
      event('live', WRITE, Date.now() - 10 * MINUTE, 60),
      event('later', STUDY, noon(8), 30),
    ]);
    renderUi(<SessionsPage />, { route: '/sessions' });
    const today = await section('Hoy');
    expect(today.getByText('0 de 1 bloque')).toBeInTheDocument();
    expect(today.getByText(/0 de 60 min/)).toBeInTheDocument();
    expect(today.getByText('En curso')).toBeInTheDocument();
    expect(today.getByRole('button', { name: startOf('live') })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
    const next = await section('Próximos');
    expect(next.getByRole('button', { name: startOf('later') })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(next.getByText(/^Empieza el /)).toBeInTheDocument();
    expect((await section('Esta semana')).getByText('0 de 1 sesión')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Por hábito' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Por día' })).toBeInTheDocument();
    await expectNoAxeViolations(document.body);
  });

  it('opens a block, with the reason of its button and the plan of its habit', async () => {
    await addHabit(STUDY, 'Estudiar');
    calendar([event('later', STUDY, noon(8), 30)]);
    const { user } = renderUi(<SessionsPage />, { route: '/sessions' });
    const next = await section('Próximos');
    await user.click(next.getByRole('button', { name: /^Bloque later/ }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Bloque later' }));
    expect(dialog.getByText('Pendiente')).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Iniciar sesión' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(dialog.getByRole('link', { name: 'Abrir el plan' })).toHaveAttribute(
      'href',
      `/habits/${STUDY}?tab=plan`,
    );
  });

  it('starts a session in its dialog, without leaving the page', async () => {
    await addHabit(WRITE, 'Escribir');
    useTimerDialog.setState({ target: null, opener: null });
    calendar([event('live', WRITE, Date.now() - 10 * MINUTE, 60)]);
    const { user } = renderUi(
      <>
        <SessionsPage />
        <ShellSession />
      </>,
      { route: '/sessions' },
    );
    const today = await section('Hoy');
    await user.click(today.getByRole('button', { name: startOf('live') }));
    expect(await screen.findByText('Paso 1 de 3: Preparar')).toBeInTheDocument();
  });

  it('lists the blocks of the week behind a chart', async () => {
    await addHabit(WRITE, 'Escribir');
    calendar([event('live', WRITE, Date.now() - 10 * MINUTE, 60)]);
    const { user } = renderUi(<SessionsPage />, { route: '/sessions' });
    await user.click(await screen.findByRole('button', { name: 'Ver detalle por hábito' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Por hábito' }));
    expect(dialog.getByText('Bloque live')).toBeInTheDocument();
    expect(dialog.getByRole('link', { name: /Ver el hábito/ })).toHaveAttribute(
      'href',
      `/habits/${WRITE}`,
    );
    expect(dialog.getByRole('link', { name: 'Ver en el calendario' })).toHaveAttribute(
      'href',
      '/calendar',
    );
  });

  it('names the block in the way instead of saying there is none', async () => {
    await addHabit(WRITE, 'Escribir');
    await addHabit(STUDY, 'Estudiar');
    const now = Date.now();
    calendar([
      event('first', WRITE, now - 20 * MINUTE, 60),
      event('second', STUDY, now - 10 * MINUTE, 60),
    ]);
    renderUi(<SessionsPage />, { route: '/sessions' });
    const today = await section('Hoy');
    expect(today.getAllByText(/se cruza con "Bloque first"/)[0]).toBeVisible();
    expect(today.getByRole('button', { name: startOf('second') })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(today.getByRole('button', { name: startOf('first') })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('says the calendar could not be read, and reads it again', async () => {
    await addHabit(WRITE, 'Escribir');
    let fails = true;
    server.use(
      http.get('/calendar/events', ({ response }) =>
        fails
          ? response.untyped(HttpResponse.json({ code: 'server_error' }, { status: 500 }))
          : response(200).json([]),
      ),
    );
    const { user } = renderUi(<SessionsPage />, { route: '/sessions' });
    const retry = await screen.findByRole('button', { name: 'Reintentar' }, { timeout: 15000 });
    expect(screen.queryByRole('region', { name: 'Hoy' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Por hábito' })).not.toBeInTheDocument();
    fails = false;
    await user.click(retry);
    expect(await screen.findByText('Sin bloques en los próximos 60 días.')).toBeInTheDocument();
  });

  it('offers to fix a broken link', async () => {
    await addHabit(STUDY, 'Estudiar', { calendar_link_broken: true });
    calendar([]);
    renderUi(<SessionsPage />, { route: '/sessions' });
    expect(
      await screen.findByRole('button', { name: 'Vincular a otra serie' }),
    ).toBeInTheDocument();
  });

  it('keeps a session of today without a block in sight, with the name of its habit', async () => {
    await addHabit(WRITE, 'Escribir', { status: 'archived' });
    await addHabit(STUDY, 'Estudiar');
    await db.focus_sessions.put(session(null, 600));
    calendar([]);
    const { user } = renderUi(<SessionsPage />, { route: '/sessions' });
    const loose = await section('Otras sesiones de hoy');
    await user.click(loose.getByRole('button', { name: /Escribir/ }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Escribir' }));
    expect(dialog.getByRole('link', { name: 'Ver resumen completo' })).toHaveAttribute(
      'href',
      '/sessions/session-null/summary',
    );
  });
});

describe('the history of sessions (flow 16)', { timeout: 20000 }, () => {
  const DAY = 24 * 60 * MINUTE;
  const past = (index: number, changes: Partial<FocusSession> = {}): FocusSession => ({
    ...session(`past-${index}`, 1500, Date.now() - (index + 2) * DAY),
    ...changes,
  });
  type User = ReturnType<typeof renderUi>['user'];

  async function onlyInterrupted(user: User) {
    await user.click(screen.getByRole('button', { name: /^Filtrar/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Filtrar' });
    await user.click(within(dialog).getByRole('combobox', { name: /^Estado/ }));
    await user.click(await screen.findByRole('option', { name: 'Interrumpidas' }));
    await user.keyboard('{Escape}');
    await user.click(within(dialog).getByRole('button', { name: 'Aplicar' }));
  }

  it('pages the sessions of earlier days and filters them by status', async () => {
    await addHabit(WRITE, 'Escribir');
    await db.focus_sessions.bulkPut([
      ...Array.from({ length: 11 }, (_, index) => past(index)),
      past(11, { status: 'interrupted' }),
      past(12, { status: 'in_progress', ended_at: null }),
      past(13, { is_deleted: true }),
      past(14, { status: 'abandoned', focused_seconds: 0 }),
    ]);
    calendar([]);
    const { user } = renderUi(<SessionsPage />, { route: '/sessions' });
    await user.click(await screen.findByRole('tab', { name: 'Historial' }));
    const history = await section('Historial');
    expect(history.getAllByRole('button')).toHaveLength(10);
    expect(history.getByText('12 sesiones')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(history.getAllByRole('button')).toHaveLength(2);
    await onlyInterrupted(user);
    expect(history.getAllByRole('button')).toHaveLength(1);
    await expectNoAxeViolations(document.body);
  });

  it('opens a session, which leads to its full summary', async () => {
    await addHabit(WRITE, 'Escribir');
    await db.focus_sessions.put(past(0, { note: 'Buen avance' }));
    calendar([]);
    const { user } = renderUi(<SessionsPage />, { route: PAST });
    await user.click((await section('Historial')).getByRole('button', { name: /Escribir/ }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Escribir' }));
    expect(await dialog.findByText('Buen avance')).toBeInTheDocument();
    expect(dialog.getByRole('link', { name: 'Ver resumen completo' })).toHaveAttribute(
      'href',
      '/sessions/session-past-0/summary',
    );
  });

  it('says when no session has the picked status', async () => {
    await addHabit(WRITE, 'Escribir');
    await db.focus_sessions.put(past(0));
    calendar([]);
    const { user } = renderUi(<SessionsPage />, { route: PAST });
    const history = await section('Historial');
    await onlyInterrupted(user);
    expect(history.getByText('No hay sesiones con ese estado.')).toBeInTheDocument();
  });

  it('stays without calendar habits and when the calendar cannot be read', async () => {
    await addHabit(WRITE, 'Escribir', { status: 'archived' });
    await db.focus_sessions.put(past(0));
    server.use(
      http.get('/calendar/events', ({ response }) =>
        response.untyped(HttpResponse.json({ code: 'server_error' }, { status: 500 })),
      ),
    );
    renderUi(<SessionsPage />, { route: PAST });
    expect((await section('Historial')).getByRole('button', { name: /Escribir/ })).toBeVisible();
  });

  it('leaves the running session out of the ones done', async () => {
    await addHabit(WRITE, 'Escribir');
    await useSessionStore.getState().start({
      habitId: WRITE,
      habitTitle: 'Escribir',
      config,
      presetId: null,
      eventInstance: null,
    });
    calendar([]);
    renderUi(<SessionsPage />, { route: '/sessions' });
    await section('Hoy');
    expect(screen.queryByText('Otras sesiones de hoy')).not.toBeInTheDocument();
  });
});

describe('a running session follows its block (flow 16, step 5)', () => {
  const seen = vi.fn();
  function Follow() {
    seen(useFollowBlock());
    return null;
  }
  const start = (eventInstance: string | null, blockEnd: number | null) =>
    useSessionStore.getState().start({
      habitId: WRITE,
      habitTitle: 'Escribir',
      config,
      presetId: null,
      eventInstance,
      blockEnd,
    });

  it('takes the new end of an event made longer', async () => {
    const begun = Date.now() - 30 * MINUTE;
    const longer = event('live', WRITE, begun, 90);
    calendar([longer]);
    // Its old end is over: it must not be the last word until the calendar answers.
    await start('live', Date.now() - 1000);
    seen.mockClear();
    renderUi(<Follow />);
    expect(seen).toHaveBeenCalledWith(false);
    expect(seen).not.toHaveBeenCalledWith(true);
    await waitFor(() =>
      expect(useSessionStore.getState().active?.blockEnd).toBe(Date.parse(longer.end_at)),
    );
  });

  it('takes the block it began in when it started without one', async () => {
    const block = event('live', WRITE, Date.now() - 10 * MINUTE, 60);
    calendar([block]);
    await start(null, null);
    renderUi(<Follow />);
    await waitFor(() =>
      expect(useSessionStore.getState().active).toMatchObject({
        eventInstance: 'live',
        blockEnd: Date.parse(block.end_at),
      }),
    );
  });
});
