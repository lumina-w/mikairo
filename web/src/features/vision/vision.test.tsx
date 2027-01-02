import { dismissToast, Toaster } from '@mikairo/ui';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { env } from '@/app/env/env';
import { FormDialogHost } from '@/app/layout/form-dialog-host';
import { OpenForm } from '@/app/routing/open-form';
import { OldVisionAddress } from '@/app/routing/vision-address';
import { pickImage } from '@/features/profile/pick-image';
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
import { trailOf } from '@/test/trail';

vi.mock('@/features/profile/pick-image', () => ({ pickImage: vi.fn() }));
vi.mock('@/features/vision/shrink-image', () => ({
  shrinkImage: () => Promise.resolve(new Blob(['x'])),
}));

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
            <Toaster label="Notificaciones" />
          </>
        ),
        children: [
          { path: '/vision', element: <VisionPage /> },
          { path: '/goals/vision/*', element: <OldVisionAddress /> },
          { path: '/goals/new', element: <OpenForm over="/vision" /> },
          { path: '/vision/edit', element: <OpenForm over="/vision" /> },
          { path: '/vision/objectives/new', element: <OpenForm over="/vision" /> },
          { path: '/vision/objectives/:id/edit', element: <OpenForm over="/vision" /> },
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

/** Chooses a value of a filter and applies it. */
async function choose(
  user: ReturnType<typeof userEvent.setup>,
  sheet: HTMLElement,
  filter: RegExp,
  option: string,
) {
  await user.click(within(sheet).getByRole('combobox', { name: filter }));
  await user.click(await screen.findByRole('option', { name: option }));
  await user.keyboard('{Escape}');
  await user.click(within(sheet).getByRole('button', { name: 'Aplicar' }));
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
  dismissToast();
  vi.useRealTimers();
});

describe('the board of the vision (flow 21)', () => {
  it('opens first and, in December without a vision, opens the next year', async () => {
    renderAt('/vision');
    expect(await screen.findByRole('region', { name: 'Mi visión para 2027' })).toBeInTheDocument();
    expect(screen.getAllByRole('tab')[0]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Empieza en 4 días')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: guitar.title });
    expect(link).toHaveAttribute('href', detail);
    const card = link.closest('li')!;
    expect(within(card).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25');
  });

  it('opens the summary of an objective over the board, with a way to edit it', async () => {
    const { user, router } = renderAt('/vision?year=2027');
    const card = await screen.findByRole('link', { name: guitar.title });
    await user.click(card);
    const dialog = within(await screen.findByRole('dialog', { name: guitar.title }));
    expect(router.state.location.pathname).toBe('/vision');
    expect(await dialog.findByRole('button', { name: 'Editar' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await user.click(card);
    await user.click(await screen.findByRole('link', { name: 'Ver detalle completo' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(detail));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('sends the address of a year to its board', async () => {
    const { router } = renderAt('/goals/vision/2027');
    await screen.findByText('Mi visión para 2027');
    expect(router.state.location.search).toBe('?year=2027');
  });

  it('changes the year from its menu, which adds the years with a vision', async () => {
    server.use(http.get('/visions', () => HttpResponse.json({ years: [2027, 2025] })));
    const { user, router } = renderAt('/vision?year=2027');
    await screen.findByText('Mi visión para 2027');
    await user.click(screen.getByRole('button', { name: 'Año de la visión: 2027' }));
    const menu = within(await screen.findByRole('menu', { name: 'Año de la visión' }));
    expect(await menu.findByRole('menuitem', { name: '2025' })).toBeInTheDocument();
    expect(menu.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      '2027 (próximo)',
      '2026 (actual)',
      '2025',
    ]);
    await user.click(menu.getByRole('menuitem', { name: '2026 (actual)' }));
    expect(router.state.location.search).toContain('year=2026');
    expect(await screen.findByText('Aún no tienes visión para 2026')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Añadir objetivo' })).not.toBeInTheDocument();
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
    await user.type(within(dialog).getByRole('textbox', { name: /^Descripción/ }), 'Cerrar bien');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Tu visión no tiene objetivos')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    // Without a title the description shows large; with one, small under it.
    expect(screen.getByText('Cerrar bien')).toHaveClass('text-style-heading-1');
    await user.click(screen.getByRole('button', { name: 'Editar portada' }));
    const edit = within(await screen.findByRole('dialog', { name: 'Editar portada' }));
    expect(edit.getByRole('textbox', { name: /^Descripción/ })).toHaveValue('Cerrar bien');
    await user.type(edit.getByRole('textbox', { name: /^Título/ }), 'Un año con calma');
    await user.click(edit.getByRole('button', { name: 'Guardar' }));
    // The cover changes just before the dialog closes, and both hold the description.
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByText('Un año con calma')).toHaveClass('text-style-heading-1');
    expect(screen.getByText('Cerrar bien')).toHaveClass('text-style-body-sm');
  });

  it('changes the image of the cover in one step and takes it out', async () => {
    vi.mocked(pickImage).mockImplementation((onPick) => onPick(new File(['x'], 'a.png')));
    const urls = ['blob:one', 'blob:two'];
    vi.stubGlobal(
      'URL',
      class extends URL {
        static override createObjectURL = () => urls.shift() ?? 'blob:other';
        static override revokeObjectURL = () => undefined;
      },
    );
    onTestFinished(() => void vi.unstubAllGlobals());
    const { user } = renderAt('/vision/edit?year=2027');
    const dialog = await screen.findByRole('dialog', { name: 'Editar portada' });
    const image = () => dialog.querySelector('img')?.getAttribute('src');
    const press = (name: string) => user.click(within(dialog).getByRole('button', { name }));
    await press(image() ? 'Cambiar imagen' : 'Añadir imagen');
    await waitFor(() => expect(image()).toBe('blob:one'));
    await press('Cambiar imagen');
    await waitFor(() => expect(image()).toBe('blob:two'));
    await press('Quitar imagen');
    expect(image()).toBeUndefined();
    expect(within(dialog).getByRole('button', { name: 'Añadir imagen' })).toBeInTheDocument();
  });

  it('filters the board and takes the filter off with its chip', async () => {
    const { user } = renderAt('/vision?year=2027');
    await user.click(await screen.findByRole('button', { name: 'Filtrar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Filtrar objetivos' });
    // The columns are the status, so the window has no filter for it.
    expect(within(sheet).queryByRole('combobox', { name: /^Estado/ })).not.toBeInTheDocument();
    await choose(user, sheet, /^Tipo/, 'Medible');
    expect(
      await screen.findByText('Ningún objetivo coincide con los filtros.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Filtrar (1)' })).toBeInTheDocument();
    // Its chip takes it off, and the board shows its columns again.
    await user.click(screen.getByRole('button', { name: 'Tipo: Medible' }));
    expect(await screen.findByRole('link', { name: guitar.title })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Filtrar' })).toBeInTheDocument();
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
    // A phone asks the model and then the image after the type.
    await next();
    expect(within(dialog).getByText('Paso 1 de 5: Específico · Parte 3 de 4')).toBeInTheDocument();
    await next();
    await next();
    expect(within(dialog).getByText('¿Cómo lo mides?')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('radio', { name: 'USD' }));
    await user.type(within(dialog).getByRole('spinbutton', { name: /^Precio/ }), '1000');
    await next();
    await write(/^Con qué cuentas/, 'Mis primas');
    await next();
    await write(/^Por qué importa/, 'Quiero ver el mar');
    await next();
    // The deadline with what it means, and then the half-years and the quarters.
    expect(within(dialog).getByRole('status')).toHaveTextContent(
      /Faltan \d+ días.*Unos 84\sUS\$ cada mes/,
    );
    await next();
    await user.clear(within(dialog).getByRole('spinbutton', { name: /^Primer semestre/ }));
    await next();
    expect(within(dialog).getByRole('spinbutton', { name: /^Cuarto trimestre/ })).toHaveValue(1000);
    // The months of a quarter a part.
    for (let quarter = 1; quarter <= 4; quarter += 1) await next();
    expect(within(dialog).getByRole('spinbutton', { name: /^Diciembre/ })).toHaveValue(1000);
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
    // Two half-years less the one left empty, four quarters and twelve months.
    expect(sent?.checkpoints).toHaveLength(17);
  });

  it('asks for the words of the cover of a new objective once it is chosen', async () => {
    vi.mocked(pickImage).mockImplementation((onPick) => onPick(new File(['x'], 'a.png')));
    const { user } = renderAt('/vision/objectives/new?year=2027');
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo objetivo' });
    const next = () => within(dialog).getByRole('button', { name: 'Siguiente' });
    await user.type(within(dialog).getByRole('textbox', { name: /^Título/ }), 'Ver el mar');
    await user.click(within(dialog).getByRole('combobox', { name: /Área/ }));
    await user.click(await screen.findByRole('option', { name: 'Ocio' }));
    await user.click(next());
    await user.click(within(dialog).getByRole('radio', { name: /Experiencia o logro/ }));
    await user.click(next());
    // Without an image nothing else is asked.
    expect(within(dialog).queryByRole('textbox')).not.toBeInTheDocument();
    expect(next()).not.toHaveAttribute('aria-disabled', 'true');
    await user.click(within(dialog).getByRole('button', { name: 'Añadir imagen' }));
    // It takes one: the other two are added from the objective.
    await within(dialog).findByRole('button', { name: 'Cambiar imagen' });
    expect(within(dialog).queryByRole('button', { name: 'Añadir imagen' })).toBeNull();
    // A phone asks its words in the next part.
    await user.click(next());
    const title = within(dialog).getByRole('textbox', { name: /^Título/ });
    expect(next()).toHaveAccessibleDescription('Escribe el título de la imagen.');
    await user.type(title, 'La playa');
    expect(next()).toHaveAccessibleDescription('Escribe la descripción de la imagen.');
    await user.type(within(dialog).getByRole('textbox', { name: /^Descripción/ }), 'Al amanecer');
    expect(next()).not.toHaveAttribute('aria-disabled', 'true');
    await user.click(within(dialog).getByRole('button', { name: 'Atrás' }));
    await user.click(within(dialog).getByRole('button', { name: 'Quitar imagen' }));
    await user.click(next());
    expect(within(dialog).getByText('¿Cómo lo mides?')).toBeInTheDocument();
  });

  it('marks every field of an objective as required or optional', async () => {
    const { user } = renderAt(`/vision/objectives/${guitar.id}/edit`);
    const dialog = await screen.findByRole('dialog', { name: 'Editar objetivo' });
    // The model goes beside the area, so the first step has one part.
    expect(within(dialog).getByText('Paso 1 de 5: Específico')).toBeInTheDocument();
    expect(within(dialog).getByRole('combobox', { name: /^Área/ })).toBeInTheDocument();
    expect(within(dialog).getByRole('textbox', { name: /^Modelo/ })).toBeInTheDocument();
    const seen = new Set<string>();
    for (let page = 0; page < 10; page += 1) {
      for (const label of dialog.querySelectorAll('label')) {
        if (label.closest('[role=radiogroup]')) continue;
        seen.add(label.textContent);
        expect(label.querySelector('[data-required], [data-optional]')).not.toBeNull();
      }
      const next = within(dialog).queryByRole('button', { name: 'Siguiente' });
      if (!next) break;
      await user.click(next);
    }
    expect([...seen]).toEqual(
      expect.arrayContaining(['Título', 'Moneda', 'Con qué cuentas (opcional)', 'Prioridad']),
    );
    expect(within(dialog).queryByText('Opcional.')).not.toBeInTheDocument();
    // Without checkpoints the priority goes with the date, and the card follows it.
    expect(within(dialog).getByRole('radiogroup', { name: /^Prioridad/ })).toBeInTheDocument();
    expect(within(dialog).getByRole('status')).toHaveTextContent(/Faltan \d+ días/);
    await user.clear(within(dialog).getByLabelText(/^Fecha límite/));
    expect(within(dialog).getByRole('status')).toHaveTextContent('Elige una fecha');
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

  /** Answers the board with the guitar changed; the moves it receives go to the list. */
  const withGuitar = (patch: Partial<typeof guitar>) => {
    const vision = example<Vision>('getVision');
    const sent: unknown[] = [];
    let objectives = vision.objectives.map((item) =>
      item.id === guitar.id ? { ...item, ...patch } : item,
    );
    server.use(
      http.get('/visions/{year}', () => HttpResponse.json({ ...vision, objectives })),
      http.post('/objectives/{id}/move', async ({ params, request }) => {
        const body = await request.json();
        sent.push(body);
        objectives = objectives.map((item) =>
          item.id === params.id ? { ...item, status: body.status } : item,
        );
        return HttpResponse.json({ ...vision, objectives });
      }),
    );
    return sent;
  };

  it('refuses at once what is not met, and says how far it is', async () => {
    const sent = withGuitar({});
    const { user } = renderAt('/vision?year=2027');
    await moveTo(user, 'Mover a Logrado');
    expect(
      await screen.findByText(/Todavía no se cumple: llevas 600\.000.* de 2\.400\.000/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(within(column('En curso')).getByRole('link', { name: guitar.title })).toBeVisible();
    expect(sent).toEqual([]);
  });

  it('refuses an achievement with tasks to do', async () => {
    withGuitar({ type: 'achievement', unit: null, target: null, met: false });
    const { user } = renderAt('/vision?year=2027');
    await moveTo(user, 'Mover a Logrado');
    expect(await screen.findByText(/le quedan tareas por hacer/)).toBeInTheDocument();
  });

  it('achieves without asking what its measure proves', async () => {
    const sent = withGuitar({ current_value: 2_400_000, met: true });
    const { user } = renderAt('/vision?year=2027');
    await moveTo(user, 'Mover a Logrado');
    expect(await screen.findByText('Objetivo logrado.')).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(sent).toMatchObject([{ status: 'achieved' }]);
  });

  it('asks before an achievement is achieved', async () => {
    withGuitar({ type: 'achievement', unit: null, target: null, met: null });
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

  it('drops a card from its menu and leaves it under its filter', async () => {
    const { user } = renderAt('/vision?year=2027');
    await moveTo(user, 'Descartar');
    const dialog = await screen.findByRole('dialog', { name: 'Descartar el objetivo' });
    await user.click(within(dialog).getByRole('button', { name: 'Descartar' }));
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: guitar.title })).not.toBeInTheDocument(),
    );
    await user.click(await screen.findByRole('button', { name: 'Filtrar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Filtrar objetivos' });
    await choose(user, sheet, /^Cómo va/, 'Descartados (1)');
    const dropped = await screen.findByRole('region', { name: 'Descartados' });
    expect(within(dropped).getByRole('link', { name: guitar.title })).toBeInTheDocument();
    // Its chip has no count, and taking it off hides them again.
    await user.click(screen.getByRole('button', { name: 'Cómo va: Descartados' }));
    expect(screen.queryByRole('region', { name: 'Descartados' })).not.toBeInTheDocument();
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
    expect(within(list).getByRole('link', { name: /Último registro/ })).toHaveAttribute(
      'href',
      '/today',
    );
    expect(screen.queryByRole('button', { name: 'Añadir valor' })).not.toBeInTheDocument();
  });

  it('says where it is, each step a link', async () => {
    renderAt(detail);
    expect(await trailOf()).toEqual([
      ['Visión', '/vision'],
      ['2027', '/vision?year=2027'],
      [guitar.title, detail],
    ]);
  });

  it('is only read once its year ended (R32)', async () => {
    at('2028-01-05');
    renderAt(detail);
    expect(await screen.findByText('Solo lectura')).toBeInTheDocument();
    expect(await screen.findByRole('list', { name: 'Cómo avanza' })).toBeInTheDocument();
    for (const name of ['Editar', 'Más acciones', 'Añadir objetivo de un periodo', 'Añadir imagen'])
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Planear|Describir)/ })).not.toBeInTheDocument();
    const refused = await fetch(`${env.apiBaseUrl}/objectives/${guitar.id}`, { method: 'DELETE' });
    expect([refused.status, ((await refused.json()) as { code: string }).code]).toEqual([
      409,
      'vision_year_closed',
    ]);
  });

  it('keeps a checkpoint closed until its window, says when it opens and lets it be edited', async () => {
    const { user } = renderAt(detail);
    expect(await screen.findByText('Podrás planearlo desde el 29 de diciembre')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Más acciones: Primer trimestre' }));
    const menu = within(await screen.findByRole('menu'));
    for (const name of [
      'Crear hábito',
      'Vincular hábitos',
      'Añadir tareas',
      'Armar la rutina semanal',
    ])
      expect(menu.getByRole('menuitem', { name: new RegExp(`^${name}`) })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
    expect(menu.getByRole('menuitem', { name: 'Editar este periodo' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('leads a closed checkpoint to the review of its quarter', async () => {
    at('2027-04-05');
    const { user } = renderAt(detail);
    await user.click(await screen.findByRole('button', { name: 'Primer trimestre' }));
    expect(await screen.findByRole('link', { name: /^Revisión del trimestre/ })).toHaveAttribute(
      'href',
      '/vision/review/2027/1',
    );
  });

  it('plans an open quarter with a new habit', async () => {
    at('2026-12-29');
    const { user, router } = renderAt(detail);
    await user.click(await screen.findByRole('button', { name: 'Más acciones: Primer trimestre' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Crear hábito' }));
    expect(await screen.findByRole('dialog', { name: 'Crear un hábito' })).toBeInTheDocument();
    expect(router.state.location).toMatchObject({
      pathname: detail,
      state: {
        form: `/habits/new?objective=${guitar.id}&checkpoint=${guitar.checkpoints[0]!.id}`,
      },
    });
  });

  it('opens the tasks of a period over the page, with the way to their own', async () => {
    const quarter = guitar.checkpoints[0]!;
    server.use(
      http.get('/objectives/{id}', () =>
        HttpResponse.json({
          ...guitar,
          checkpoints: [{ ...quarter, goal: null, tasks_count: 4, tasks_done: 1 }],
        }),
      ),
    );
    const { user } = renderAt(detail);
    const list = within(await screen.findByRole('list', { name: 'Cómo avanza' }));
    await user.click(list.getByRole('link', { name: /^Tareas: Primer trimestre/ }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Tareas: Primer trimestre' }));
    expect(dialog.getByRole('tab', { name: 'Pendientes' })).toBeInTheDocument();
    expect(dialog.getByRole('link', { name: 'Ver todas las tareas' })).toHaveAttribute(
      'href',
      `${detail}/checkpoints/${quarter.id}`,
    );
  });

  it('turns an open month into a goal of the month', async () => {
    at('2027-01-10');
    const quarter = guitar.checkpoints[0]!;
    const january = {
      ...quarter,
      id: crypto.randomUUID(),
      span: 'month' as const,
      period_start: '2027-01-01',
      period_end: '2027-01-31',
      opens_on: '2026-12-29',
      state: 'open' as const,
      goal: null,
    };
    server.use(
      http.get('/objectives/{id}', () =>
        HttpResponse.json({
          ...guitar,
          checkpoints: [{ ...quarter, state: 'open' as const }, january],
        }),
      ),
    );
    const { user, router } = renderAt(detail);
    await user.click(await screen.findByRole('button', { name: 'Más acciones: Enero' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Crear meta del mes' }));
    expect(router.state.location.state).toMatchObject({
      form: expect.stringContaining(`horizon=monthly&period_start=2027-01-01`) as string,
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
    expect(screen.queryByRole('heading', { name: 'Lo que definiste' })).not.toBeInTheDocument();
  });

  it('gathers what can be done with an open achievement checkpoint in one menu', async () => {
    at('2026-12-29');
    server.use(
      http.get('/objectives/{id}', () =>
        HttpResponse.json({ ...guitar, type: 'achievement' as const }),
      ),
    );
    const { user, router } = renderAt(detail);
    await user.click(await screen.findByRole('button', { name: /^Más acciones: / }));
    const menu = await screen.findByRole('menu', { name: /^Más acciones: / });
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual([
      'Marcar como logrado',
      'Crear hábito',
      'Vincular hábitos',
      'Hacerlo principal',
      'Editar este periodo',
      'Eliminar este periodo',
    ]);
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
    await user.click(await screen.findByRole('button', { name: 'Más acciones: Primer trimestre' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Hacerlo principal' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Nuevo objetivo principal del trimestre',
    });
    expect(
      within(dialog).getByText(/Viene de tu objetivo del trimestre: Comprar una guitarra/),
    ).toBeVisible();
    expect(within(dialog).queryByRole('combobox', { name: /Área/ })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Siguiente' }));
    expect(within(dialog).getByRole('textbox', { name: /^Título/ })).toHaveValue(guitar.title);
  });

  it('says that an achievement without tasks happens or not, and offers them', async () => {
    at('2026-12-29');
    server.use(
      http.get('/objectives/{id}', () =>
        HttpResponse.json({
          ...guitar,
          type: 'achievement' as const,
          unit: null,
          minimum: null,
          target: null,
          progress_pct: 0,
        }),
      ),
      http.get('/objectives/{id}/progress', () =>
        HttpResponse.json({
          habits: [],
          goals: [],
          tasks: { total: 0, done: 0, late: 0 },
          savings: null,
          last: null,
          projection: null,
          carried_to: null,
        }),
      ),
    );
    const { user, router } = renderAt(detail);
    expect(await screen.findByText('Se cumple o no')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Añadir tareas' }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        `${detail}/checkpoints/${guitar.checkpoints[0]!.id}`,
      ),
    );
  });

  const choosesImage = () =>
    vi.mocked(pickImage).mockImplementation((onPick) => onPick(new File(['x'], 'a.png')));
  const addsImage = async (user: ReturnType<typeof userEvent.setup>) => {
    choosesImage();
    await user.click(await screen.findByRole('button', { name: 'Añadir imagen' }));
    return screen.findByRole('dialog', { name: 'Añadir imagen' });
  };
  const uploads = () => {
    const seen = vi.fn();
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'POST' && request.url.endsWith('/images')) seen();
    });
    return seen;
  };

  it('adds an image only with its title and its description', async () => {
    const sent = uploads();
    // The server of the tests cannot read a multipart body; the browser specs send a real one.
    server.use(
      http.post('/objectives/{id}/images', () => HttpResponse.json(guitar, { status: 201 })),
    );
    const append = vi.spyOn(FormData.prototype, 'append');
    onTestFinished(() => append.mockRestore());
    const { user } = renderAt(detail);
    const dialog = await addsImage(user);
    expect(dialog.querySelector('img')).toBeInTheDocument();
    const confirm = () => user.click(within(dialog).getByRole('button', { name: 'Añadir' }));
    await confirm();
    const title = within(dialog).getByRole('textbox', { name: /^Título/ });
    const description = within(dialog).getByRole('textbox', { name: /^Descripción/ });
    expect(title).toHaveAccessibleDescription(/Escribe el título de la imagen/);
    expect(description).toHaveAccessibleDescription(/Escribe la descripción de la imagen/);
    await user.type(title, 'Mi rincón');
    await user.type(description, '   ');
    await confirm();
    expect(sent).not.toHaveBeenCalled();
    await user.type(description, 'Con la luz de la tarde');
    await confirm();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent).toHaveBeenCalledOnce();
    expect(append).toHaveBeenCalledWith('title', 'Mi rincón');
    expect(append).toHaveBeenCalledWith('description', 'Con la luz de la tarde');
  });

  it('saves nothing when the dialog of a new image is closed', async () => {
    const sent = uploads();
    const { user } = renderAt(detail);
    const dialog = await addsImage(user);
    await user.type(within(dialog).getByRole('textbox', { name: /^Título/ }), 'Mi rincón');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByText('Mi rincón')).not.toBeInTheDocument();
    expect(sent).not.toHaveBeenCalled();
  });

  it('keeps the words of an image that could not be saved', async () => {
    server.use(
      http.post('/objectives/{id}/images', () =>
        HttpResponse.json(problem(413, 'payload_too_large', 'Too large'), { status: 413 }),
      ),
    );
    const { user } = renderAt(detail);
    const dialog = await addsImage(user);
    const title = within(dialog).getByRole('textbox', { name: /^Título/ });
    await user.type(title, 'Mi rincón');
    await user.type(within(dialog).getByRole('textbox', { name: /^Descripción/ }), 'De tarde');
    await user.click(within(dialog).getByRole('button', { name: 'Añadir' }));
    expect(
      await within(dialog).findByText('La imagen pesa demasiado. Prueba con otra.'),
    ).toBeInTheDocument();
    expect(title).toHaveValue('Mi rincón');
  });

  it('keeps the dialog of an image without a connection, and does not save it', async () => {
    const { user } = renderAt(detail);
    const dialog = await addsImage(user);
    const title = within(dialog).getByRole('textbox', { name: /^Título/ });
    await user.type(title, 'Mi rincón');
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    onTestFinished(() => {
      online.mockRestore();
      // The page is gone by then, so the query client no longer hears the event.
      onlineManager.setOnline(true);
    });
    act(() => void window.dispatchEvent(new Event('offline')));
    expect(title).toHaveValue('Mi rincón');
    expect(within(dialog).getByRole('button', { name: 'Añadir' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('completes an image saved before its words were mandatory', async () => {
    const old = { ...guitar.images[0]!, title: null, description: null };
    server.use(
      http.get('/objectives/{id}', () => HttpResponse.json({ ...guitar, images: [old] }), {
        once: true,
      }),
    );
    const { user } = renderAt(detail);
    expect(await screen.findByText('Falta el título y la descripción')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Describir la imagen 1' }));
    const dialog = await screen.findByRole('dialog', { name: 'Describir la imagen 1' });
    await user.type(within(dialog).getByRole('textbox', { name: /^Título/ }), 'Mi guitarra');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    const description = within(dialog).getByRole('textbox', { name: /^Descripción/ });
    expect(description).toHaveAccessibleDescription(/Escribe la descripción de la imagen/);
    await user.type(description, 'La primera');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('La primera')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByText(/^Falta (el título|la descripción)/)).not.toBeInTheDocument(),
    );
  });

  it('describes a reference image', async () => {
    const { user } = renderAt(detail);
    await user.click(await screen.findByRole('button', { name: 'Describir la imagen 1' }));
    const dialog = await screen.findByRole('dialog', { name: 'Describir la imagen 1' });
    const title = within(dialog).getByRole('textbox', { name: /Título/ });
    await user.clear(title);
    await user.type(title, 'La de mis sueños');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('La de mis sueños')).toBeInTheDocument();
  });

  it('drops it with a note and takes it up again', async () => {
    const { user } = renderAt(detail);
    await user.click(await screen.findByRole('button', { name: 'Más acciones' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Descartar' }));
    const dialog = await screen.findByRole('dialog', { name: 'Descartar el objetivo' });
    await user.type(within(dialog).getByRole('textbox', { name: /Nota/ }), 'Otro año');
    await user.click(within(dialog).getByRole('button', { name: 'Descartar' }));
    await user.click(await screen.findByRole('button', { name: 'Retomar' }));
    expect(await screen.findByRole('button', { name: 'Editar' })).toBeInTheDocument();
  });

  it('deletes it without asking for it again', async () => {
    const read = vi.fn();
    const { user, router } = renderAt(detail);
    await screen.findByRole('heading', { name: guitar.title });
    await user.click(await screen.findByRole('button', { name: 'Más acciones' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Eliminar' }));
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
    await user.click(await screen.findByRole('button', { name: 'Más acciones' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Eliminar' }));
    const dialog = await screen.findByRole('alertdialog', { name: '¿Eliminar el objetivo?' });
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe(detail);
    expect(await screen.findByRole('heading', { name: guitar.title })).toBeInTheDocument();
  });
});
