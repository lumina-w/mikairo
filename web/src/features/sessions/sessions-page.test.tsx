import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Habit } from '@/features/habits/use-habits';
import {
  blockProgress,
  blocksOf,
  type CalendarEvent,
  nextBlock,
  startableBlock,
} from '@/features/sessions/session-blocks';
import { useSessionStore } from '@/features/sessions/session-store';
import { SessionsPage } from '@/features/sessions/sessions-page';
import { useFollowBlock } from '@/features/sessions/use-follow-block';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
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

/** What the calendar answers for today and for the days after. */
function calendar(today: CalendarEvent[], later: CalendarEvent[] = []) {
  server.use(
    http.get('/calendar/events', ({ query }) =>
      HttpResponse.json(query.get('from') === query.get('to') ? today : later),
    ),
  );
}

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

describe('the Sessions page (flow 16)', { timeout: 20000 }, () => {
  it('shows what starts now, the block of today and when the next one is', async () => {
    await addHabit(WRITE, 'Escribir');
    await addHabit(STUDY, 'Estudiar');
    const now = Date.now();
    calendar(
      [event('live', WRITE, now - 10 * MINUTE, 60)],
      [event('later', STUDY, now + 26 * 60 * MINUTE, 30)],
    );
    renderUi(<SessionsPage />, { route: '/sessions' });
    const live = await section('Ahora');
    expect(live.getByText('Bloque live')).toBeInTheDocument();
    expect(live.getByRole('button', { name: 'Preparar sesión' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
    const today = await section('Hoy');
    expect(today.getByText(/0 de 60 min/)).toBeInTheDocument();
    expect(today.getByText('En curso')).toBeInTheDocument();
    const next = await section('Próximos');
    expect(next.getByText('Estudiar')).toBeInTheDocument();
    expect(next.getByText(/^Próximo bloque: /)).toBeInTheDocument();
    expect(next.queryByText('Escribir')).not.toBeInTheDocument();
    await expectNoAxeViolations(document.body);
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
    const live = await section('Ahora');
    // On the card, and as the reason of the disabled button.
    expect(live.getAllByText(/se cruza con "Bloque first"/)[0]).toBeVisible();
    const buttons = live.getAllByRole('button', { name: 'Preparar sesión' });
    expect(buttons.filter((each) => each.getAttribute('aria-disabled') === 'true')).toHaveLength(1);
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
    expect(screen.queryByRole('region', { name: 'Próximos' })).not.toBeInTheDocument();
    fails = false;
    await user.click(retry);
    const next = await section('Próximos');
    expect(next.getByText('Sin bloques en los próximos 60 días.')).toBeInTheDocument();
  });

  it('keeps the name of an archived habit and offers to fix a broken link', async () => {
    await addHabit(WRITE, 'Escribir', { status: 'archived' });
    await addHabit(STUDY, 'Estudiar', { calendar_link_broken: true });
    await db.focus_sessions.put(session(null, 600));
    calendar([]);
    renderUi(<SessionsPage />, { route: '/sessions' });
    expect(await screen.findByRole('link', { name: /Escribir/ })).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Vincular a otra serie' }),
    ).toBeInTheDocument();
  });
});

describe('the history of sessions (flow 16)', { timeout: 20000 }, () => {
  const DAY = 24 * 60 * MINUTE;
  const past = (index: number, changes: Partial<FocusSession> = {}): FocusSession => ({
    ...session(`past-${index}`, 1500, Date.now() - (index + 2) * DAY),
    ...changes,
  });

  it('pages the sessions of earlier days and filters them by status', async () => {
    await addHabit(WRITE, 'Escribir');
    await db.focus_sessions.bulkPut([
      ...Array.from({ length: 11 }, (_, index) => past(index)),
      past(11, { status: 'interrupted' }),
      past(12, { status: 'in_progress', ended_at: null }),
      past(13, { is_deleted: true }),
    ]);
    calendar([]);
    const { user } = renderUi(<SessionsPage />, { route: '/sessions' });
    const history = await section('Historial');
    expect(history.getAllByRole('link')).toHaveLength(10);
    expect(history.getByText('12 sesiones')).toBeInTheDocument();
    expect(history.getAllByRole('link')[0]).toHaveAttribute(
      'href',
      '/sessions/session-past-0/summary',
    );
    await user.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(history.getAllByRole('link')).toHaveLength(2);
    await user.click(screen.getByRole('combobox', { name: 'Estado' }));
    await user.click(await screen.findByRole('option', { name: 'Interrumpidas' }));
    expect(history.getAllByRole('link')).toHaveLength(1);
    await expectNoAxeViolations(document.body);
  });

  it('says when no session has the picked status', async () => {
    await addHabit(WRITE, 'Escribir');
    await db.focus_sessions.put(past(0));
    calendar([]);
    const { user } = renderUi(<SessionsPage />, { route: '/sessions' });
    const history = await section('Historial');
    await user.click(screen.getByRole('combobox', { name: 'Estado' }));
    await user.click(await screen.findByRole('option', { name: 'Interrumpidas' }));
    expect(history.getByText('No hay sesiones con ese estado.')).toBeInTheDocument();
  });

  it('stays when the calendar cannot be read', async () => {
    await addHabit(WRITE, 'Escribir');
    await db.focus_sessions.put(past(0));
    server.use(
      http.get('/calendar/events', ({ response }) =>
        response.untyped(HttpResponse.json({ code: 'server_error' }, { status: 500 })),
      ),
    );
    renderUi(<SessionsPage />, { route: '/sessions' });
    await screen.findByRole('button', { name: 'Reintentar' }, { timeout: 15000 });
    expect((await section('Historial')).getByRole('link', { name: /Escribir/ })).toBeVisible();
  });

  it('leaves the running session out of the ones done today', async () => {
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
    expect(await screen.findByRole('button', { name: 'Ir a la sesión' })).toBeInTheDocument();
    await section('Historial');
    expect(screen.queryByText('Sesiones hechas')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Escribir/ })).not.toBeInTheDocument();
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
