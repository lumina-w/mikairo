import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HabitHistory } from '@/features/habits/habit-detail/habit-history';
import type { HabitLog, HabitStats, PeriodResult } from '@/features/habits/use-habit-detail';
import type { Habit } from '@/features/habits/use-habits';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { addDaysLocal } from '@/shared/lib/dates';
import { wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();
const habit = example<Habit>('getHabit');

const first = <T,>(items: readonly T[]): T => {
  const [item] = items;
  if (!item) throw new Error('The contract lacks an example');
  return item;
};
const result = first(example<{ results: PeriodResult[] }>('getHabitHistory').results);
const log = first(example<{ results: HabitLog[] }>('listLogs').results);

const day = (date: string, patch: Partial<PeriodResult> = {}): PeriodResult => ({
  ...result,
  id: date,
  period_start: date,
  period_end: date,
  state: 'target',
  ...patch,
});

const serveHistory = (results: PeriodResult[]) =>
  server.use(
    http.get('/habits/{id}/history', () =>
      HttpResponse.json({ count: results.length, next: null, previous: null, results }),
    ),
  );
const serveStats = (series: Partial<HabitStats['series'][number]>[]) =>
  server.use(
    http.get('/habits/{id}/stats', () => {
      const stats = example<HabitStats>('getHabitStats');
      const point = first(stats.series);
      return HttpResponse.json({
        ...stats,
        series: series.map((patch) => ({ ...point, extra_value: null, ...patch })),
      });
    }),
  );

const show = () => renderUi(<HabitHistory habit={habit} today="2026-11-20" />);
const rows = async () => within(await screen.findByRole('region', { name: 'Historial' }));

beforeEach(() => {
  mockSession.signedIn = true;
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-20T15:00:00Z') });
  serveStats([]);
});
afterEach(async () => {
  vi.useRealTimers();
  await wipeLocalData();
});

describe('the history of a habit (flow 07)', { timeout: 20000 }, () => {
  it('lists a row per period, the running one first and the longer horizons out', async () => {
    serveHistory([
      day('2026-11-19', { protected_by_freeze: true, state: 'failed', met_minimum: false }),
      day('2026-11-09', { id: 'week', horizon: 'week', is_primary: false }),
      day('2025-12-31'),
    ]);
    serveStats([
      {
        period_start: '2026-11-20',
        period_end: '2026-11-20',
        total_value: 500,
        met_minimum: false,
        is_open: true,
      },
    ]);
    show();
    const items = (await rows()).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent(/Viernes, 20 de noviembre/);
    expect(items[0]).toHaveTextContent(/500 ml/);
    expect(items[0]).toHaveTextContent(/En curso/);
    expect(items[1]).toHaveTextContent(/No cumplido/);
    expect(items[1]).toHaveTextContent(/Protegido con un protector/);
    expect(items[2]).toHaveTextContent(/31 de diciembre de 2025/);
  });

  it('reads every page of the history, shows ten rows and filters them by result', async () => {
    const results = Array.from({ length: 12 }, (_, index) =>
      day(addDaysLocal('2026-11-19', -index), index === 11 ? { state: 'failed' } : {}),
    );
    server.use(
      http.get('/habits/{id}/history', ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get('page'));
        return HttpResponse.json({
          count: 12,
          next: page === 1 ? 'https://api.example.test/history?page=2' : null,
          previous: null,
          results: page === 1 ? results.slice(0, 6) : results.slice(6),
        });
      }),
    );
    const { user } = show();
    const list = await rows();
    expect(list.getAllByRole('listitem')).toHaveLength(10);
    expect(list.getByText('12 periodos')).toBeInTheDocument();
    const pages = screen.getByRole('navigation', { name: 'Páginas del historial' });
    await user.click(within(pages).getByRole('button', { name: /siguiente/i }));
    expect(list.getAllByRole('listitem')).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Filtrar' }));
    const filters = await screen.findByRole('dialog', { name: 'Filtrar' });
    await user.click(within(filters).getByRole('combobox', { name: /^Resultado/ }));
    await user.click(await screen.findByRole('option', { name: 'No cumplido' }));
    await user.keyboard('{Escape}');
    await user.click(within(filters).getByRole('button', { name: 'Aplicar' }));
    await waitFor(() => expect(list.getAllByRole('listitem')).toHaveLength(1));
    await user.click(screen.getByRole('button', { name: 'Resultado: No cumplido' }));
    expect(list.getAllByRole('listitem')).toHaveLength(10);
  });

  it('opens the logs of one period, of every page and without the deleted ones', async () => {
    serveHistory([day('2026-11-19')]);
    const asked: string[] = [];
    server.use(
      http.get('/logs', ({ request }) => {
        const query = new URL(request.url).searchParams;
        asked.push(`${query.get('from')} ${query.get('to')}`);
        const own = {
          ...log,
          habit: habit.id,
          local_date: '2026-11-19',
          client_created_at: '2026-11-19T14:00:00Z',
        };
        return HttpResponse.json(
          query.get('cursor')
            ? { next: null, previous: null, results: [{ ...own, id: 'b', value: 750 }] }
            : {
                next: 'https://api.example.test/logs?cursor=more',
                previous: null,
                results: [
                  { ...own, id: 'a', value: 500 },
                  { ...own, id: 'c', value: 999, is_deleted: true },
                ],
              },
        );
      }),
    );
    const { user } = show();
    await user.click((await rows()).getByRole('button', { name: /19 de noviembre/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Jueves, 19 de noviembre' });
    const logs = within(
      await within(dialog).findByRole('region', { name: 'Registros del periodo' }),
    );
    expect(logs.getAllByRole('listitem')).toHaveLength(2);
    expect(logs.getByText('750 ml')).toBeInTheDocument();
    expect(logs.queryByText('999 ml')).not.toBeInTheDocument();
    expect(new Set(asked)).toEqual(new Set(['2026-11-19 2026-11-19']));
  });

  it('says when a period has no logs, and offers to try again when they fail', async () => {
    serveHistory([day('2026-11-19')]);
    server.use(
      http.get('/logs', () => HttpResponse.json({ next: null, previous: null, results: [] })),
    );
    const { user, unmount } = show();
    await user.click((await rows()).getByRole('button', { name: /19 de noviembre/ }));
    expect(await screen.findByText('No registraste nada en este periodo.')).toBeInTheDocument();
    unmount();

    server.use(
      http.get('/logs', () =>
        HttpResponse.json(problem(500, 'server_error', 'Server error'), { status: 500 }),
      ),
    );
    const again = show();
    await again.user.click((await rows()).getByRole('button', { name: /19 de noviembre/ }));
    expect(await screen.findByText('No pudimos cargar esta parte')).toBeInTheDocument();
    expect(screen.queryByText('No registraste nada en este periodo.')).not.toBeInTheDocument();
  });

  it('has no filter while every period ended the same', async () => {
    serveHistory([day('2026-11-19'), day('2026-11-18')]);
    show();
    expect((await rows()).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Filtrar' })).not.toBeInTheDocument();
  });

  it('has a text of its own and no filter before the first period', async () => {
    serveHistory([]);
    show();
    expect(await screen.findByText('Todavía no hay datos.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Filtrar' })).not.toBeInTheDocument();
  });
});
