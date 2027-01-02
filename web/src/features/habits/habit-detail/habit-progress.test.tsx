import { Tabs } from '@mikairo/ui';
import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HabitProgress } from '@/features/habits/habit-detail/habit-progress';
import type { HabitStats, PeriodResult } from '@/features/habits/use-habit-detail';
import type { Habit } from '@/features/habits/use-habits';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { addDaysLocal } from '@/shared/lib/dates';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

type Point = HabitStats['series'][number];

const server = setupMockServer();
const TODAY = '2026-11-20';
const base: Habit = { ...example<Habit>('getHabit'), start_date: '2026-09-01' };

const point = (start: string, patch: Partial<Point> = {}): Point => ({
  period_start: start,
  period_end: start,
  total_value: 2000,
  extra_value: null,
  met_minimum: true,
  met_target: false,
  protected_by_freeze: false,
  is_open: false,
  ...patch,
});
const days = (start: string, count: number, met = count) =>
  Array.from({ length: count }, (_, index) =>
    point(addDaysLocal(start, index), { met_minimum: index < met }),
  );

const NOVEMBER = { range_start: '2026-11-01', range_end: '2026-11-30' };
const OCTOBER = { range_start: '2026-10-01', range_end: '2026-10-31' };

let asked: string[];
function serve(answer: (period: string, anchor: string | null) => Partial<HabitStats>) {
  server.use(
    http.get('/habits/{id}/stats', ({ request }) => {
      const query = new URL(request.url).searchParams;
      const period = query.get('period') ?? '';
      const anchor = query.get('anchor');
      asked.push(`${period} ${anchor ?? 'now'}`);
      return HttpResponse.json({
        ...example<HabitStats>('getHabitStats'),
        ...answer(period, anchor),
      });
    }),
  );
}

/** In its tab: the period and the filter show in the row of the tabs. */
const show = (patch: Partial<Habit> = {}) =>
  renderUi(
    <Tabs
      aria-label="Secciones"
      invalidLabel="Revisa esta sección"
      value="progress"
      onValueChange={() => undefined}
      items={[
        {
          value: 'progress',
          label: 'Progreso',
          panel: <HabitProgress habit={{ ...base, ...patch }} today={TODAY} />,
        },
      ]}
    />,
  );

beforeEach(() => {
  mockSession.signedIn = true;
  asked = [];
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-20T15:00:00Z') });
  serve((_, anchor) =>
    anchor
      ? { ...OCTOBER, series: days('2026-10-01', 31, 10) }
      : { ...NOVEMBER, series: days('2026-11-01', 19) },
  );
});
afterEach(() => {
  vi.useRealTimers();
});

describe('the progress of a habit (flow 07)', { timeout: 20000 }, () => {
  it('opens on the month of a daily habit, compared with the one before', async () => {
    show();
    expect(await screen.findByText('Noviembre de 2026')).toBeInTheDocument();
    expect(
      await screen.findByText(
        '19 de 19 días cumplidos · 47 puntos más que en los mismos días del mes anterior',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Total (ml)')).toBeInTheDocument();
    expect(screen.getByText('Promedio de 2000 ml por día')).toBeInTheDocument();
    expect(screen.getByText('En el objetivo')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Lo que registraste' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Día a día' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Tus mejores días de la semana' }),
    ).toBeInTheDocument();
    expect(asked).toEqual(expect.arrayContaining(['month now', 'month 2026-10-31']));
    // The usual period is no filter.
    expect(screen.getByRole('button', { name: 'Filtrar' })).toBeInTheDocument();
  });

  it('moves to the month before and back', async () => {
    const { user } = show();
    await user.click(await screen.findByRole('button', { name: 'Mes anterior' }));
    expect(await screen.findByText('Octubre de 2026')).toBeInTheDocument();
    await waitFor(() => expect(asked).toContain('month 2026-10-01'));
    await user.click(screen.getByRole('button', { name: 'Ir al actual' }));
    expect(await screen.findByText('Noviembre de 2026')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mes siguiente' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('changes the period in the filter and returns to the usual one from its chip', async () => {
    const { user } = show();
    await user.click(await screen.findByRole('button', { name: 'Filtrar' }));
    const filters = await screen.findByRole('dialog', { name: 'Filtrar' });
    await user.click(within(filters).getByRole('combobox', { name: /^Periodo/ }));
    await user.click(await screen.findByRole('option', { name: 'Trimestre' }));
    await user.keyboard('{Escape}');
    await user.click(within(filters).getByRole('button', { name: 'Aplicar' }));
    expect(await screen.findByText('T4 2026')).toBeInTheDocument();
    await waitFor(() => expect(asked).toContain('quarter now'));
    await user.click(screen.getByRole('button', { name: 'Periodo: Trimestre' }));
    expect(await screen.findByText('Noviembre de 2026')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Periodo: Trimestre' })).not.toBeInTheDocument();
  });

  it('compares nothing and stops at the period the habit started in', async () => {
    show({ start_date: '2026-11-03' });
    expect(await screen.findByText('19 de 19 días cumplidos')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mes anterior' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(asked).toEqual(['month now']);
  });

  it('ends at the month an archived habit was archived in, compared up to that day', async () => {
    serve((_, anchor) =>
      anchor === '2026-09-30'
        ? {
            range_start: '2026-09-01',
            range_end: '2026-09-30',
            series: days('2026-09-01', 30, 10),
          }
        : { ...OCTOBER, series: days('2026-10-01', 10, 5) },
    );
    show({ status: 'archived', archived_at: '2026-10-11T15:00:00Z' });
    expect(await screen.findByText('Octubre de 2026')).toBeInTheDocument();
    // The ten days before it was archived against the first ten of September, all met.
    expect(
      await screen.findByText(
        '5 de 10 días cumplidos · 50 puntos menos que en los mismos días del mes anterior',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mes siguiente' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('opens on the quarter of a weekly habit, without the map of days', async () => {
    serve(() => ({
      range_start: '2026-10-01',
      range_end: '2026-12-31',
      series: [point('2026-11-02', { period_end: '2026-11-08' })],
    }));
    show({ frequency: 'weekly' });
    expect(await screen.findByText('T4 2026')).toBeInTheDocument();
    expect(await screen.findByText('Cada punto es una semana.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Día a día' })).not.toBeInTheDocument();
  });

  it('shows the map in place of the chart for a yes or no habit', async () => {
    show({ unit: 'yes_no', minimum: 1, target: 1 });
    expect(await screen.findByRole('heading', { name: 'Día a día' })).toBeInTheDocument();
    expect(screen.getByText('Veces hecho')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Lo que registraste' })).not.toBeInTheDocument();
    expect(screen.queryByText('En el objetivo')).not.toBeInTheDocument();
  });

  it('speaks of the ideal of a habit to quit', async () => {
    show({ kind: 'negative', minimum: 3000, target: 2000 });
    expect(await screen.findByText('En el ideal')).toBeInTheDocument();
    expect(
      screen.getByText('Cada punto es un día, frente a tu máximo y tu ideal.'),
    ).toBeInTheDocument();
  });

  it('shows the last twelve of a monthly habit, with no navigator and no filter', async () => {
    const [first] = example<{ results: PeriodResult[] }>('getHabitHistory').results;
    if (!first) throw new Error('The contract lacks an example');
    const results = Array.from({ length: 14 }, (_, index): PeriodResult => {
      const month = String((index % 12) + 1).padStart(2, '0');
      const start = `${index < 12 ? 2025 : 2026}-${month}-01`;
      return {
        ...first,
        id: `m${index}`,
        horizon: 'month',
        period_start: start,
        period_end: start,
      };
    });
    server.use(
      http.get('/habits/{id}/history', () =>
        HttpResponse.json({ count: 14, next: null, previous: null, results }),
      ),
    );
    serve(() => ({ ...NOVEMBER, series: [] }));
    show({ frequency: 'monthly' });
    expect(await screen.findByText('12 de 12 meses cumplidos')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Filtrar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mes anterior' })).not.toBeInTheDocument();
  });

  it('says so when the period has nothing, and offers to try again when it fails', async () => {
    serve(() => ({ ...NOVEMBER, series: [] }));
    const { unmount } = show();
    expect(await screen.findByText('En este periodo no hay datos.')).toBeInTheDocument();
    unmount();
    server.use(
      http.get('/habits/{id}/stats', () =>
        HttpResponse.json(problem(500, 'server_error', 'Server error'), { status: 500 }),
      ),
    );
    show();
    expect(await screen.findByText('No pudimos cargar esta parte')).toBeInTheDocument();
  });
});
