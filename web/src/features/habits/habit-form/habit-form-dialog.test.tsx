import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FormDialogHost } from '@/app/layout/form-dialog-host';
import { OpenForm } from '@/app/routing/open-form';
import type { User } from '@/features/account/use-me';
import { loadDraft } from '@/features/habits/habit-form/draft-store';
import type { Habit } from '@/features/habits/use-habits';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { db } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';

const server = setupMockServer();

let created: Record<string, unknown> | undefined;

beforeEach(async () => {
  mockSession.signedIn = true;
  created = undefined;
  await db.ui_state.clear();
  server.use(
    http.post('/habits', async ({ request }) => {
      created = await request.json();
      return HttpResponse.json(example<Habit>('getHabit'), { status: 201 });
    }),
  );
});

afterEach(() => vi.restoreAllMocks());

/** The dialog over `under`, as the app shell mounts it; `wide` is the card of a desktop. */
function renderForm({ under = '/today', wide = false } = {}) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: wide && query.includes('min-width'),
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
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
          { path: '/today', element: <Opener /> },
          { path: '/habits', element: <Opener /> },
          { path: '/habits/new', element: <OpenForm over="/habits" /> },
          { path: '*', element: null },
        ],
      },
    ],
    { initialEntries: [under] },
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

function Opener() {
  const openForm = useOpenForm();
  return (
    <button type="button" onClick={() => openForm('/habits/new')}>
      Nuevo hábito
    </button>
  );
}

type Actor = ReturnType<typeof renderForm>['user'];

const titleField = () => screen.getByRole('textbox', { name: /^Nombre(?! de)/ });
const nextButton = () => screen.findByRole('button', { name: 'Siguiente' });

async function next(actor: Actor, times = 1) {
  for (let index = 0; index < times; index += 1) await actor.click(await nextButton());
}

/** Goes on until the last page, where the habit is created. */
async function toTheEnd(actor: Actor) {
  while (!screen.queryByRole('button', { name: 'Crear hábito' })) await next(actor);
}

async function open(actor: Actor) {
  await actor.click(await screen.findByRole('button', { name: 'Nuevo hábito' }));
  return screen.findByRole('dialog', { name: 'Crear un hábito' });
}

async function placeWater(actor: Actor) {
  await actor.click(await screen.findByRole('button', { name: /Salud/ }));
  await actor.click(screen.getByRole('button', { name: /Física/ }));
  await actor.click(screen.getByText('Hidratación'));
}

async function nameWater(actor: Actor) {
  await placeWater(actor);
  await next(actor);
  await actor.type(titleField(), 'Tomar agua');
}

// Each test walks several steps of the form, which takes long under the full suite's load.
describe('create a habit (flow 06)', { timeout: 20000 }, () => {
  it('opens over Today, creates the habit and stays there', async () => {
    const { user: actor, router } = renderForm();
    await open(actor);
    expect(router.state.location.pathname).toBe('/today');
    await nameWater(actor);
    await toTheEnd(actor);
    expect(screen.getByRole('heading', { name: 'Cada día' })).toBeInTheDocument();
    await actor.click(screen.getByRole('button', { name: 'Crear hábito' }));
    await waitFor(() => expect(created).toBeDefined());
    expect(created).toMatchObject({
      title: 'Tomar agua',
      link_type: 'free',
      frequency: 'daily',
      schedule_days: [1, 2, 3, 4, 5, 6, 7],
      start: 'today',
      horizon_days: 30,
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(router.state.location.pathname).toBe('/today');
    expect(await loadDraft()).toBeUndefined();
  });

  it('opens its address over the list of habits', async () => {
    const { router } = renderForm({ under: '/habits/new' });
    expect(await screen.findByRole('dialog', { name: 'Crear un hábito' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/habits');
  });

  it.each([false, true])(
    'keeps Next and the later tabs closed until the step is complete, wide %s',
    async (wide) => {
      const { user: actor } = renderForm({ wide });
      const dialog = await open(actor);
      const tab = (name: RegExp) => within(dialog).getByRole('tab', { name, hidden: true });
      expect(await nextButton()).toHaveAttribute('aria-disabled', 'true');
      expect(tab(/Nombre y tipo/)).toHaveAttribute('aria-disabled', 'true');
      await placeWater(actor);
      expect(await nextButton()).not.toHaveAttribute('aria-disabled', 'true');
      expect(tab(/Nombre y tipo/)).not.toHaveAttribute('aria-disabled', 'true');
      expect(tab(/Frecuencia/)).toHaveAttribute('aria-disabled', 'true');
      await next(actor);

      const title = titleField();
      expect(await nextButton()).toHaveAttribute('aria-disabled', 'true');
      await actor.type(title, 'Leer 20');
      expect(title).toHaveAccessibleDescription(/El nombre no puede llevar números/);
      expect(await nextButton()).toHaveAttribute('aria-disabled', 'true');
      await next(actor);
      expect(title).toBeInTheDocument();
      await actor.clear(title);
      await actor.type(title, 'Leer');
      expect(await nextButton()).not.toHaveAttribute('aria-disabled', 'true');
      expect(tab(/Frecuencia/)).not.toHaveAttribute('aria-disabled', 'true');
    },
  );

  it('joins the short pages on a wide card', async () => {
    const { user: actor } = renderForm({ wide: true });
    await open(actor);
    await nameWater(actor);
    await next(actor, 3);
    expect(screen.getByText('¿Cada cuánto? · Parte 1 de 2')).toBeInTheDocument();
    expect(screen.getByText('Días')).toBeInTheDocument();
  });

  it('explains why a calendar habit is not possible for this subcategory', async () => {
    const { user: actor } = renderForm({ wide: true });
    await open(actor);
    await nameWater(actor);
    await next(actor, 2);
    const calendar = await screen.findByRole('radio', { name: /De calendario/ });
    expect(calendar).toHaveAttribute('aria-disabled', 'true');
  });

  it('asks to confirm a month day above 28 before saving', async () => {
    const { user: actor } = renderForm({ wide: true });
    await open(actor);
    await nameWater(actor);
    await next(actor, 3);
    await actor.click(screen.getByRole('button', { name: 'Mensual' }));
    await actor.click(screen.getByRole('combobox', { name: /días del mes/ }));
    await actor.click(await screen.findByRole('option', { name: 'Días del mes' }));
    await next(actor);
    await actor.click(screen.getByRole('button', { name: '1' }));
    expect(await nextButton()).toHaveAttribute('aria-disabled', 'true');
    await actor.click(screen.getByRole('button', { name: '31' }));
    await toTheEnd(actor);
    await actor.click(screen.getByRole('button', { name: 'Crear hábito' }));
    expect(await screen.findByText('Algunos meses no tienen ese día')).toBeInTheDocument();
    expect(created).toBeUndefined();
    await actor.click(screen.getByRole('button', { name: 'Entendido, crear' }));
    await waitFor(() =>
      expect(created).toMatchObject({
        frequency: 'monthly',
        monthly_mode: 'month_days',
        month_days: [31],
        month_days_confirmed: true,
      }),
    );
  });

  it('sends a taken title back to the name step', async () => {
    server.use(
      http.post(
        '/habits',
        () =>
          HttpResponse.json(
            { type: 'x', title: 'Taken', status: 409, code: 'habit_title_taken' },
            { status: 409 },
          ),
        { once: true },
      ),
    );
    const { user: actor } = renderForm();
    await open(actor);
    await nameWater(actor);
    await toTheEnd(actor);
    await actor.click(screen.getByRole('button', { name: 'Crear hábito' }));
    expect(
      await screen.findByText('Ya tienes un hábito con ese nombre en esta subcategoría.'),
    ).toBeInTheDocument();
    expect(titleField()).toHaveValue('Tomar agua');
  });

  it('creates an "Otro" subcategory and picks it', async () => {
    const { user: actor } = renderForm();
    await open(actor);
    await actor.click(await screen.findByRole('button', { name: /Salud/ }));
    await actor.click(screen.getByRole('button', { name: /Física/ }));
    await actor.click(screen.getByRole('button', { name: /Otro/ }));
    await actor.type(
      screen.getByLabelText('Nombre de la subcategoría', { exact: false }),
      'Ajedrez',
    );
    await actor.click(screen.getByRole('radio', { name: /Dejar un hábito/ }));
    await actor.click(screen.getByRole('button', { name: 'Crear subcategoría' }));
    expect(await screen.findByText('Ajedrez')).toBeInTheDocument();
    await next(actor);
    expect(titleField()).toBeInTheDocument();
  });

  it('offers the existing label when the name is taken', async () => {
    const { user: actor } = renderForm({ wide: true });
    await open(actor);
    await nameWater(actor);
    await next(actor);
    await actor.click(await screen.findByRole('button', { name: 'Crear etiqueta' }));
    await actor.type(screen.getByLabelText('Nombre de la etiqueta', { exact: false }), 'Mañana');
    await actor.click(screen.getByRole('button', { name: 'Crear' }));
    expect(await screen.findByText('Ya tienes una etiqueta con ese nombre.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Usar la existente' })).toBeInTheDocument();
  });

  it('keeps what was filled in when it closes and offers it on the next visit', async () => {
    const { user: actor } = renderForm();
    await open(actor);
    await nameWater(actor);
    await waitFor(async () => expect((await loadDraft())?.draft.title).toBe('Tomar agua'));
    await actor.click(screen.getByRole('button', { name: 'Cerrar el formulario' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByRole('alertdialog')).toBeNull();
    await actor.click(screen.getByRole('button', { name: 'Nuevo hábito' }));
    await actor.click(await screen.findByRole('button', { name: 'Seguir' }));
    expect(await screen.findByRole('textbox', { name: /^Nombre(?! de)/ })).toHaveValue(
      'Tomar agua',
    );
  });

  it('asks the times of a weekly habit first and explains its amounts with them', async () => {
    const { user: actor } = renderForm({ wide: true });
    await open(actor);
    await nameWater(actor);
    await next(actor, 3);
    await actor.click(screen.getByRole('button', { name: 'Semanal' }));
    const times = screen.getByText('Veces por semana');
    expect(
      times.compareDocumentPosition(screen.getByText('Días')) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await actor.click(screen.getByRole('button', { name: 'Una vez más' }));
    await next(actor, 3);
    expect(
      await screen.findByText(/^4 veces por semana\. Cada vez, con .+ es tu objetivo\.$/),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Mínimo cada vez', { exact: false })).toBeInTheDocument();
    await toTheEnd(actor);
    expect(screen.getByRole('heading', { name: 'Cada vez' })).toBeInTheDocument();
  });

  it('gives the withdrawn sensitive data consent in place and goes on creating', async () => {
    let consent = false;
    let failures = 1;
    const me = () => ({ ...example<User>('getMe'), sensitive_data_consent: consent });
    server.use(
      http.get('/me', () => HttpResponse.json(me())),
      http.patch('/me', async ({ request }) => {
        if (failures > 0) {
          failures -= 1;
          return HttpResponse.json(
            { type: 'x', title: 'Down', status: 503, code: 'rate_limited' },
            { status: 503 },
          );
        }
        expect(await request.json()).toEqual({ sensitive_data_consent: true });
        consent = true;
        return HttpResponse.json(me());
      }),
    );
    const { user: actor } = renderForm();
    await open(actor);
    await nameWater(actor);
    await toTheEnd(actor);
    await actor.click(screen.getByRole('button', { name: 'Crear hábito' }));
    const dialog = await screen.findByRole('alertdialog', {
      name: '¿Autorizas el uso de tus datos sensibles?',
    });
    expect(created).toBeUndefined();
    await actor.click(within(dialog).getByRole('button', { name: 'Autorizar' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'No pudimos guardar tu autorización',
    );
    expect(created).toBeUndefined();
    await actor.click(within(dialog).getByRole('button', { name: 'Intentar de nuevo' }));
    await waitFor(() => expect(created).toMatchObject({ title: 'Tomar agua' }));
  });
});
