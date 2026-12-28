import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FormDialogHost } from '@/app/layout/form-dialog-host';
import { OpenForm } from '@/app/routing/open-form';
import { OldVisionAddress } from '@/app/routing/vision-address';
import { ObjectiveDetailPage } from '@/features/vision/objective-detail-page';
import type { Vision } from '@/features/vision/use-vision';
import { VisionPage } from '@/features/vision/vision-page';
import { example } from '@/mocks/examples';
import { resetMockVision } from '@/mocks/handlers/vision';
import { http, problem } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';

const server = setupMockServer();
const guitar = example<Vision>('getVision').objectives[0]!;
const detail = `/vision/objectives/${guitar.id}`;

function renderAt(route: string) {
  const router = createMemoryRouter(
    [
      {
        element: (
          <>
            <Outlet />
            <FormDialogHost />
          </>
        ),
        children: [
          { path: '/vision', element: <VisionPage /> },
          { path: '/goals/vision/*', element: <OldVisionAddress /> },
          { path: '/goals/new', element: <OpenForm over="/vision" /> },
          { path: '/vision/edit', element: <OpenForm over="/vision" /> },
          { path: '/vision/objectives/new', element: <OpenForm over="/vision" /> },
          { path: '/vision/objectives/:id', element: <ObjectiveDetailPage /> },
          { path: '/habits/new', element: <p>habit form</p> },
        ],
      },
    ],
    { initialEntries: [route] },
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { user: userEvent.setup(), router };
}

const at = (date: string) => vi.setSystemTime(new Date(`${date}T15:00:00Z`));

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  at('2026-12-28');
  mockSession.signedIn = true;
  resetMockVision();
  await wipeLocalData();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('the board of the vision (flow 21)', () => {
  it('opens first and, in December without a vision, opens the next year', async () => {
    renderAt('/vision');
    expect(await screen.findByRole('region', { name: 'Mi visión para 2027' })).toBeInTheDocument();
    expect(screen.getAllByRole('tab')[0]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Empieza en 4 días')).toBeInTheDocument();
    const card = screen.getByRole('listitem');
    expect(within(card).getByRole('link', { name: guitar.title })).toHaveAttribute('href', detail);
    expect(within(card).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25');
  });

  it('sends the address of a year to its board, and stops at the next one', async () => {
    const { router } = renderAt('/goals/vision/2027');
    await screen.findByText('Mi visión para 2027');
    expect(router.state.location.search).toBe('?year=2027');
    expect(screen.getByRole('button', { name: 'Año siguiente' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('keeps the old addresses of an objective', async () => {
    const { router } = renderAt(`/goals${detail}`);
    await screen.findByRole('heading', { level: 1, name: guitar.title });
    expect(router.state.location.pathname).toBe(detail);
  });

  it('creates the vision of a year', async () => {
    const { user } = renderAt('/vision?year=2026');
    await screen.findByText('Aún no tienes visión para 2026');
    await user.click(screen.getByRole('button', { name: 'Crear mi visión' }));
    const dialog = await screen.findByRole('dialog', { name: 'Crear mi visión' });
    await user.type(within(dialog).getByRole('textbox', { name: /Frase del año/ }), 'Cerrar bien');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Tu visión no tiene objetivos')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByText('Cerrar bien')).toBeInTheDocument();
  });

  it('filters the board by status', async () => {
    const { user } = renderAt('/vision?year=2027');
    await user.click(await screen.findByRole('button', { name: 'Filtros' }));
    const sheet = await screen.findByRole('dialog', { name: 'Filtrar objetivos' });
    await user.click(within(sheet).getByRole('button', { name: 'Descartado' }));
    await user.click(within(sheet).getByRole('button', { name: 'Ver objetivos' }));
    expect(
      await screen.findByText('Ningún objetivo coincide con los filtros.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Filtros (1)' })).toBeInTheDocument();
  });

  it('adds an objective with the even split of its measure', async () => {
    let sent: components['schemas']['ObjectiveCreate'] | undefined;
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'POST' && request.url.endsWith('/visions/2027/objectives'))
        void request
          .clone()
          .json()
          .then((body: components['schemas']['ObjectiveCreate']) => {
            sent = body;
          });
    });
    const { user } = renderAt('/vision/objectives/new?year=2027');
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo objetivo' });
    const next = () => user.click(within(dialog).getByRole('button', { name: 'Siguiente' }));
    const write = (name: RegExp, value: string) =>
      user.type(within(dialog).getByRole('textbox', { name }), value);
    await user.click(within(dialog).getByRole('combobox', { name: /Área/ }));
    await user.click(await screen.findByRole('option', { name: 'Ocio' }));
    await user.click(within(dialog).getByRole('radio', { name: /Material/ }));
    await next();
    await write(/^Título/, 'Viajar a la costa');
    await next();
    await write(/^Por qué importa/, 'Quiero ver el mar');
    await next();
    const price = within(dialog).getByRole('spinbutton', { name: /^Precio/ });
    await user.type(price, '1000000');
    await next();
    expect(within(dialog).getByRole('spinbutton', { name: 'Cuarto trimestre' })).toHaveValue(
      1_000_000,
    );
    await user.clear(within(dialog).getByRole('spinbutton', { name: 'Primer semestre' }));
    await next();
    await user.click(within(dialog).getByRole('button', { name: 'Guardar objetivo' }));
    expect(await screen.findByRole('link', { name: 'Viajar a la costa' })).toBeInTheDocument();
    expect(sent).toMatchObject({ area: 'leisure', type: 'material', target: 1_000_000 });
    expect(sent?.checkpoints).toHaveLength(5);
  });

  it('says an area is full before anything is typed', async () => {
    const vision = example<Vision>('getVision');
    server.use(
      http.get('/visions/{year}', () =>
        HttpResponse.json({
          ...vision,
          objectives: Array.from({ length: 5 }, (_, index) => ({ ...guitar, id: `o${index}` })),
        }),
      ),
    );
    const { user } = renderAt('/vision/objectives/new?year=2027');
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo objetivo' });
    await user.click(within(dialog).getByRole('combobox', { name: /Área/ }));
    await user.click(await screen.findByRole('option', { name: 'Ocio' }));
    await user.click(within(dialog).getByRole('radio', { name: /Material/ }));
    expect(within(dialog).getByRole('button', { name: 'Siguiente' })).toHaveAccessibleDescription(
      /ya tiene cinco objetivos/,
    );
  });
});

describe('an objective (flow 21)', () => {
  it('keeps a checkpoint closed until its window and says when it opens', async () => {
    renderAt(detail);
    expect(await screen.findByText('Podrás planearla desde el 29 de diciembre')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Crear hábito' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hacerla mi meta' })).not.toBeInTheDocument();
  });

  it('leads a closed checkpoint to the review of its quarter', async () => {
    at('2027-04-05');
    renderAt(detail);
    expect(await screen.findByRole('link', { name: /^Revisión del trimestre/ })).toHaveAttribute(
      'href',
      '/vision/review/2027/1',
    );
  });

  it('plans an open quarter with a new habit', async () => {
    at('2026-12-29');
    const { user, router } = renderAt(detail);
    await user.click(await screen.findByRole('button', { name: 'Crear hábito' }));
    await screen.findByText('habit form');
    expect(router.state.location.search).toBe(
      `?objective=${guitar.id}&checkpoint=${guitar.checkpoints[0]!.id}`,
    );
  });

  it('leads an open achievement with its mark and plans it from a menu', async () => {
    at('2026-12-29');
    server.use(
      http.get('/objectives/{id}', () =>
        HttpResponse.json({ ...guitar, type: 'achievement' as const }),
      ),
    );
    const { user, router } = renderAt(detail);
    expect(await screen.findByRole('button', { name: 'Marcar lograda' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Crear hábito' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Más acciones: / }));
    const menu = await screen.findByRole('menu', { name: /^Más acciones: / });
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual(['Crear hábito', 'Vincular hábitos', 'Hacerla mi meta']);
    await user.click(within(menu).getByRole('menuitem', { name: 'Crear hábito' }));
    await screen.findByText('habit form');
    expect(router.state.location.search).toBe(
      `?objective=${guitar.id}&checkpoint=${guitar.checkpoints[0]!.id}`,
    );
  });

  it('turns an open quarter into its goal, with the area and the period decided', async () => {
    at('2026-12-29');
    const { user } = renderAt(detail);
    server.use(http.get('/goals/locks', () => HttpResponse.json([])));
    await user.click(await screen.findByRole('button', { name: 'Hacerla mi meta' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nueva meta' });
    expect(within(dialog).getByText(/Planea una etapa de Comprar una guitarra/)).toBeVisible();
    expect(within(dialog).queryByRole('combobox', { name: /Área/ })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Siguiente' }));
    expect(within(dialog).getByRole('textbox', { name: /^Título/ })).toHaveValue(guitar.title);
  });

  it('drops it with a note and takes it up again', async () => {
    const { user } = renderAt(detail);
    await user.click(await screen.findByRole('button', { name: 'Descartar' }));
    const dialog = await screen.findByRole('dialog', { name: 'Descartar el objetivo' });
    await user.type(within(dialog).getByRole('textbox', { name: /Nota/ }), 'Otro año');
    await user.click(within(dialog).getByRole('button', { name: 'Descartar' }));
    await user.click(await screen.findByRole('button', { name: 'Retomar' }));
    expect(await screen.findByRole('button', { name: 'Marcar como logrado' })).toBeInTheDocument();
  });

  it('deletes it without asking for it again', async () => {
    const read = vi.fn();
    const { user, router } = renderAt(detail);
    await screen.findByRole('heading', { name: guitar.title });
    await user.click(screen.getByRole('button', { name: 'Eliminar' }));
    server.use(
      http.get('/objectives/{id}', () => {
        read();
        return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
      }),
    );
    const dialog = await screen.findByRole('alertdialog', { name: '¿Eliminar el objetivo?' });
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/vision'));
    expect(read).not.toHaveBeenCalled();
  });

  it('says why it cannot be deleted while something runs from it', async () => {
    server.use(
      http.delete('/objectives/{id}', () =>
        HttpResponse.json(problem(409, 'objective_in_use', 'In use'), { status: 409 }),
      ),
    );
    const { user, router } = renderAt(detail);
    await user.click(await screen.findByRole('button', { name: 'Eliminar' }));
    const dialog = await screen.findByRole('alertdialog', { name: '¿Eliminar el objetivo?' });
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe(detail);
    expect(await screen.findByRole('heading', { name: guitar.title })).toBeInTheDocument();
  });
});
