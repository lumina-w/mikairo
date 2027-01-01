import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { ReportsPage } from '@/features/reports/reports-page';
import { mockSession } from '@/mocks/state';
import { onDay } from '@/test/clock';
import { setupMockServer } from '@/test/msw';

setupMockServer();
// A Wednesday, so the open week has closed days, in the year of the mocked vision.
onDay('2027-03-17');

beforeEach(() => {
  mockSession.signedIn = true;
  localStorage.removeItem('kairo.reportOrganize');
});

/** Changes one dropdown of the organizing part of the window and applies it. */
async function organize(user: ReturnType<typeof userEvent.setup>, field: string, option: string) {
  await user.click(await screen.findByRole('button', { name: 'Filtrar y organizar' }));
  const sheet = within(
    await screen.findByRole('dialog', { name: 'Filtrar y organizar el reporte' }),
  );
  await user.click(sheet.getByRole('combobox', { name: field }));
  await user.click(await screen.findByRole('option', { name: option }));
  await user.click(sheet.getByRole('button', { name: 'Aplicar' }));
}

function renderReports(route: string) {
  const router = createMemoryRouter(
    [{ path: '/reports/:horizon?/:periodStart?', element: <ReportsPage /> }],
    { initialEntries: [route] },
  );
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

describe('reports (flow 17)', () => {
  it('shows the focused against the scheduled minutes per habit and per branch', async () => {
    renderReports('/reports/week/current?section=time');
    const time = (await screen.findByRole('heading', { name: 'Tiempo' })).closest('section')!;
    const byBranch = within(time).getByRole('table', {
      name: 'Minutos de enfoque frente a los programados, por área y categoría',
    });
    expect(within(byBranch).getAllByRole('row').length).toBeGreaterThan(1);
    expect(
      within(byBranch).getByRole('columnheader', { name: 'Área o categoría' }),
    ).toBeInTheDocument();
  });

  it('shows one part of the report at a time and keeps it in the address', async () => {
    const user = userEvent.setup();
    const router = renderReports('/reports/week/current');
    await screen.findByRole('heading', { name: 'Resumen' });
    expect(screen.queryByText('Tomar agua')).not.toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Hábitos' }));
    expect(await screen.findByText('Tomar agua')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Resumen' })).not.toBeInTheDocument();
    expect(router.state.location.search).toBe('?section=habits');
  });

  it('filters with one dropdown each, the category only after its area', async () => {
    const user = userEvent.setup();
    renderReports('/reports/week/current?section=habits');
    await user.click(await screen.findByRole('button', { name: 'Filtrar y organizar' }));
    const filters = within(
      await screen.findByRole('dialog', { name: 'Filtrar y organizar el reporte' }),
    );
    expect(filters.queryByRole('combobox', { name: 'Categoría' })).not.toBeInTheDocument();
    await user.click(filters.getByRole('combobox', { name: 'Área' }));
    const [, area] = await screen.findAllByRole('option');
    await user.click(area!);
    await user.keyboard('{Escape}');
    expect(filters.getByRole('combobox', { name: 'Categoría' })).toBeInTheDocument();

    await user.click(filters.getByRole('combobox', { name: 'Tipo' }));
    await user.click(await screen.findByRole('option', { name: 'A dejar' }));
    await user.keyboard('{Escape}');
    await user.click(filters.getByRole('button', { name: 'Aplicar' }));
    expect(screen.getByText('No fumar')).toBeInTheDocument();
    expect(screen.queryByText('Tomar agua')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tipo: A dejar' })).toBeInTheDocument();
  });

  it('groups the habits by their result and remembers it on the device', async () => {
    const user = userEvent.setup();
    renderReports('/reports/week?section=habits');
    await organize(user, 'Agrupar por', 'Resultado');
    expect(screen.getByRole('heading', { level: 3, name: 'No aprobado' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Aprobado' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Sin evaluar' })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('kairo.reportOrganize') ?? '{}')).toMatchObject({
      group: 'result',
    });
  });

  it('shows only the areas, each with its minimum and its times at target', async () => {
    const user = userEvent.setup();
    renderReports('/reports/week?section=areas');
    await organize(user, 'Mostrar', 'Solo áreas');
    const areas = within(screen.getByRole('table', { name: 'Cumplimiento por área' }));
    expect(areas.getByRole('columnheader', { name: 'Mínimo' })).toBeInTheDocument();
    expect(areas.getByText(/^\d+ veces en objetivo$/)).toBeInTheDocument();
  });

  it('organizes each part with its own choices, and the Summary with none', async () => {
    const user = userEvent.setup();
    renderReports('/reports/week?section=time');
    await organize(user, 'Mostrar', 'Por hábito');
    expect(screen.getByRole('heading', { level: 3, name: 'Por hábito' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 3, name: 'Por área' })).not.toBeInTheDocument();
    expect(screen.getByText('del tiempo programado')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Resumen' }));
    expect(await screen.findByRole('button', { name: 'Filtrar' })).toBeInTheDocument();
  });

  it('keeps the part and the filters when the menu changes the horizon', async () => {
    const user = userEvent.setup();
    const router = renderReports('/reports/week/current?section=habits');
    await user.click(await screen.findByRole('button', { name: 'Filtrar y organizar' }));
    const filters = within(
      await screen.findByRole('dialog', { name: 'Filtrar y organizar el reporte' }),
    );
    await user.click(filters.getByRole('combobox', { name: 'Tipo' }));
    await user.click(await screen.findByRole('option', { name: 'A dejar' }));
    await user.keyboard('{Escape}');
    await user.click(filters.getByRole('button', { name: 'Aplicar' }));

    await user.click(screen.getByRole('button', { name: 'Tipo de reporte: Semanal' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Trimestral' }));
    expect(
      await screen.findByRole('button', { name: 'Tipo de reporte: Trimestral' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/reports/quarter');
    expect(router.state.location.search).toBe('?section=habits');
    expect(await screen.findByRole('button', { name: 'Tipo: A dejar' })).toBeInTheDocument();
  });

  it('names the week with its dates under it, and says when it is the open one', async () => {
    const user = userEvent.setup();
    renderReports('/reports/week');
    const period = within(await screen.findByRole('group', { name: 'Periodo del reporte' }));
    expect(period.getByText(/^Semana \d+$/)).toBeInTheDocument();
    expect(period.queryByText(/· en curso$/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ir al periodo en curso' }));
    expect(await screen.findByText(/ al .+ · en curso$/)).toBeInTheDocument();
    expect(screen.queryByText(/Generado el/)).not.toBeInTheDocument();
  });

  it('compares a closed report with the one before and draws the trend', async () => {
    renderReports('/reports/week');
    const progress = within(await screen.findByRole('region', { name: 'Evolución' }));
    expect(progress.getByText(/que el periodo anterior \(Semana \d+/)).toBeInTheDocument();
    expect(
      progress.getByRole('table', { name: 'Cumplimiento de los últimos periodos' }),
    ).toBeInTheDocument();
  });

  it('does not compare the open period, whose days ahead count as not met', async () => {
    renderReports('/reports/week/current');
    const progress = within(await screen.findByRole('region', { name: 'Evolución' }));
    expect(progress.queryByText(/que el periodo anterior/)).not.toBeInTheDocument();
  });

  it('compares each type of habit with the report before, only once the period closed', async () => {
    const user = userEvent.setup();
    renderReports('/reports/week');
    // The mocked weeks follow the same pattern.
    expect(await screen.findAllByText('Igual que el periodo anterior')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Ir al periodo en curso' }));
    expect(await screen.findByText(/· en curso$/)).toBeInTheDocument();
    expect(await screen.findByText('Hábitos aprobados')).toBeInTheDocument();
    expect(screen.queryByText('Igual que el periodo anterior')).not.toBeInTheDocument();
  });

  it('opens the summary of a habit over the report', async () => {
    const user = userEvent.setup();
    renderReports('/reports/week/current?section=habits');
    await user.click(await screen.findByRole('button', { name: 'Tomar agua' }));
    expect(await screen.findByRole('dialog', { name: 'Tomar agua' })).toBeInTheDocument();
  });

  it('opens the summary of a goal over the report', async () => {
    const user = userEvent.setup();
    renderReports('/reports/quarter/current');
    const goals = (await screen.findByRole('heading', { name: 'Metas' })).closest('section')!;
    await user.click(within(goals).getAllByRole('button')[0]!);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('explains the result, the compliance and the average', async () => {
    const user = userEvent.setup();
    renderReports('/reports/week');
    for (const [name, text] of [
      ['Qué significa el resultado', /^Aprobado en objetivo:/],
      ['Cómo se calcula el cumplimiento', /divididas entre las veces programadas/],
      ['Cómo se calcula el promedio', /todos los hábitos pesan lo mismo/],
    ] as const) {
      await user.click(await screen.findByRole('button', { name }));
      expect(await screen.findByText(text)).toBeInTheDocument();
      await user.keyboard('{Escape}');
    }
  });

  it('tells a year with its vision, quarters and months', async () => {
    renderReports('/reports/year/current');
    expect(await screen.findByRole('region', { name: /^Visión \d{4}$/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^T1 / })).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/reports\/quarter\/\d{4}-01-01$/),
    );
    expect(screen.getByText('Meses del año')).toBeInTheDocument();
  });
});
