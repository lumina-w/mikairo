import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FormDialogHost } from '@/app/layout/form-dialog-host';
import { OpenForm } from '@/app/routing/open-form';
import { OldVisionAddress } from '@/app/routing/vision-address';
import { byOrder, placeObjective } from '@/features/vision/board-order';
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
    await write(/^Título/, 'Viajar a la costa');
    await user.click(within(dialog).getByRole('combobox', { name: /Área/ }));
    await user.click(await screen.findByRole('option', { name: 'Ocio' }));
    await next();
    await user.click(within(dialog).getByRole('radio', { name: /Material/ }));
    // A phone asks the model and the images after the type.
    await next();
    expect(within(dialog).getByText('Paso 1 de 5: Específico · Parte 3 de 3')).toBeInTheDocument();
    await next();
    expect(within(dialog).getByText('¿Cómo lo mides?')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('radio', { name: 'USD' }));
    await user.type(within(dialog).getByRole('spinbutton', { name: /^Precio/ }), '1000');
    await next();
    expect(within(dialog).getByRole('status')).toHaveTextContent(
      /Para llegar el 31 de diciembre son unos 84\sUS\$ cada mes/,
    );
    await write(/^Con qué cuentas/, 'Mis primas');
    await next();
    await write(/^Por qué importa/, 'Quiero ver el mar');
    await next();
    // The deadline first, and then what each period should have reached.
    await next();
    expect(within(dialog).getByRole('spinbutton', { name: 'Cuarto trimestre' })).toHaveValue(1000);
    await user.clear(within(dialog).getByRole('spinbutton', { name: 'Primer semestre' }));
    await user.click(within(dialog).getByRole('button', { name: 'Guardar objetivo' }));
    expect(await screen.findByRole('link', { name: 'Viajar a la costa' })).toBeInTheDocument();
    expect(sent).toMatchObject({
      area: 'leisure',
      type: 'material',
      currency: 'usd',
      // Dollars are stored in cents.
      target: 100_000,
    });
    expect(sent?.resources).toBe('Mis primas');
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
    expect(within(dialog).getByRole('button', { name: 'Siguiente' })).toHaveAccessibleDescription(
      /ya tiene cinco objetivos/,
    );
  });
});

describe('the columns of the board (flow 27)', () => {
  const column = (name: string) => screen.getByRole('region', { name });
  const moveTo = async (user: ReturnType<typeof userEvent.setup>, to: string) => {
    await user.click(await screen.findByRole('button', { name: `Mover ${guitar.title}` }));
    await user.click(await screen.findByRole('menuitem', { name: to }));
  };

  it('moves a card at once and keeps it there', async () => {
    const { user } = renderAt('/vision?year=2027');
    await moveTo(user, 'Mover a Por empezar');
    expect(
      await within(column('Por empezar')).findByRole('link', { name: guitar.title }),
    ).toBeInTheDocument();
    expect(within(column('Por empezar')).getByText('25 % de avance')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `Mover ${guitar.title}` })).toHaveFocus();
  });

  it('asks before an objective is achieved', async () => {
    const { user } = renderAt('/vision?year=2027');
    await moveTo(user, 'Mover a Logrado');
    const dialog = await screen.findByRole('alertdialog', { name: '¿Lo lograste?' });
    expect(screen.getByRole('region', { name: 'En curso', hidden: true })).toHaveTextContent(
      guitar.title,
    );
    await user.click(within(dialog).getByRole('button', { name: 'Marcar como logrado' }));
    expect(
      await within(column('Logrado')).findByRole('link', { name: guitar.title }),
    ).toBeInTheDocument();
  });

  it('puts the card back when the API refuses it', async () => {
    server.use(
      http.post('/objectives/{id}/move', () =>
        HttpResponse.json(problem(422, 'objective_limit_reached', 'Limit'), { status: 422 }),
      ),
    );
    const { user } = renderAt('/vision?year=2027');
    await moveTo(user, 'Mover a Por empezar');
    await waitFor(() =>
      expect(within(column('En curso')).getByRole('link', { name: guitar.title })).toBeVisible(),
    );
  });

  it('drops a card from its menu and leaves it under the filter', async () => {
    const { user } = renderAt('/vision?year=2027');
    await moveTo(user, 'Descartar');
    const dialog = await screen.findByRole('dialog', { name: 'Descartar el objetivo' });
    await user.click(within(dialog).getByRole('button', { name: 'Descartar' }));
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: guitar.title })).not.toBeInTheDocument(),
    );
    await user.click(await screen.findByRole('button', { name: 'Filtros' }));
    const sheet = await screen.findByRole('dialog', { name: 'Filtrar objetivos' });
    await user.click(within(sheet).getByRole('button', { name: 'Descartado' }));
    await user.click(within(sheet).getByRole('button', { name: 'Ver objetivos' }));
    const dropped = await screen.findByRole('region', { name: 'Descartados' });
    expect(within(dropped).getByRole('link', { name: guitar.title })).toBeInTheDocument();
  });

  it('keeps the order a person gives to a column', () => {
    const row = (id: string, status: 'active' | 'planned', sort_order: number) => ({
      ...guitar,
      id,
      status,
      sort_order,
    });
    const rows = [row('a', 'planned', 0), row('b', 'planned', 1), row('c', 'active', 0)];
    const order = (list: typeof rows, status: string) =>
      [...list]
        .filter((item) => item.status === status)
        .sort(byOrder)
        .map(({ id }) => id);
    expect(order(placeObjective(rows, 'b', 'planned', 'a') as never, 'planned')).toEqual([
      'b',
      'a',
    ]);
    expect(order(placeObjective(rows, 'c', 'planned', 'b') as never, 'planned')).toEqual([
      'a',
      'c',
      'b',
    ]);
    expect(placeObjective(rows, 'x', 'planned', undefined)).toEqual(rows);
  });
});

describe('an objective (flow 21)', () => {
  it('shows how each module goes and records nothing (flow 27)', async () => {
    renderAt(detail);
    const list = await screen.findByRole('list', { name: 'Cómo avanza' });
    expect(within(list).getByRole('link', { name: /^Practicar guitarra/ })).toHaveAttribute(
      'href',
      expect.stringContaining('/habits/'),
    );
    expect(within(list).getByText('22 de 26 cumplidos · racha de 4')).toBeInTheDocument();
    expect(within(list).getByText('3 de 5 hechas')).toBeInTheDocument();
    expect(within(list).getByRole('link', { name: /Último registro/ })).toHaveAttribute(
      'href',
      '/today',
    );
    expect(screen.queryByRole('button', { name: 'Añadir valor' })).not.toBeInTheDocument();
  });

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
    expect(await screen.findByRole('dialog', { name: 'Crear un hábito' })).toBeInTheDocument();
    expect(router.state.location).toMatchObject({
      pathname: detail,
      state: {
        form: `/habits/new?objective=${guitar.id}&checkpoint=${guitar.checkpoints[0]!.id}`,
      },
    });
  });

  it('leaves the details out when the objective has none', async () => {
    server.use(
      http.get('/objectives/{id}', () =>
        HttpResponse.json({ ...guitar, item_model: null, verification: null, resources: null }),
      ),
    );
    renderAt(detail);
    await screen.findByRole('heading', { level: 1, name: guitar.title });
    expect(screen.queryByRole('heading', { name: 'Detalles' })).not.toBeInTheDocument();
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
    expect(await screen.findByRole('dialog', { name: 'Crear un hábito' })).toBeInTheDocument();
    expect(router.state.location).toMatchObject({
      pathname: detail,
      state: {
        form: `/habits/new?objective=${guitar.id}&checkpoint=${guitar.checkpoints[0]!.id}`,
      },
    });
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
