import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { User } from '@/features/account/use-me';
import { loadDraft, saveDraft } from '@/features/habits/habit-form/draft-store';
import { newDraft } from '@/features/habits/habit-form/habit-draft';
import { HabitFormPage } from '@/features/habits/habit-form/habit-form-page';
import type { Habit } from '@/features/habits/use-habits';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { db } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

type LifeAreaTree = components['schemas']['LifeAreaTree'];
type Subcategory = components['schemas']['Subcategory'];

const server = setupMockServer();

function Where() {
  const location = useLocation();
  return <output data-testid="path">{location.pathname + location.search}</output>;
}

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

afterEach(() => server.events.removeAllListeners());

function renderForm() {
  return renderUi(
    <>
      <Routes>
        <Route path="/habits/new" element={<HabitFormPage />} />
        <Route path="*" element={null} />
      </Routes>
      <Where />
    </>,
    { route: '/habits/new' },
  );
}

type Actor = ReturnType<typeof renderForm>['user'];

async function next(actor: Actor, times = 1) {
  for (let index = 0; index < times; index += 1)
    await actor.click(await screen.findByRole('button', { name: 'Siguiente' }));
}

async function placeWater(actor: Actor) {
  await actor.click(await screen.findByRole('button', { name: /Salud/ }));
  await actor.click(screen.getByRole('button', { name: /Física/ }));
  await actor.click(screen.getByText('Hidratación'));
}

// Each test walks several steps of the form, which takes long under the full suite's load.
describe('create a habit (flow 06)', { timeout: 20000 }, () => {
  it('walks the seven steps and creates a build habit', async () => {
    const { user: actor } = renderForm();
    expect(await screen.findByText('Paso 1 de 7')).toBeInTheDocument();
    await placeWater(actor);
    await next(actor);
    await actor.type(screen.getByLabelText('Nombre', { exact: false }), 'Tomar agua');
    await next(actor);
    expect(await screen.findByText('Libre o con calendario')).toBeInTheDocument();
    await next(actor, 4);
    expect(await screen.findByText('Avisos y resumen')).toBeInTheDocument();
    expect(screen.getByText('Tomar agua')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Categoría' })).toBeInTheDocument();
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
    await waitFor(() => expect(screen.getByTestId('path')).not.toHaveTextContent('/habits/new'));
    expect(await loadDraft()).toBeUndefined();
  });

  it('stops on a step until its answers are valid', async () => {
    const { user: actor } = renderForm();
    await placeWater(actor);
    await next(actor);
    await actor.type(screen.getByLabelText('Nombre', { exact: false }), 'Leer 20');
    await next(actor);
    expect(await screen.findByText('El nombre no puede llevar números.')).toBeInTheDocument();
    expect(screen.getByText('Ponle nombre')).toBeInTheDocument();
  });

  it('explains why a calendar habit is not possible for this subcategory', async () => {
    const { user: actor } = renderForm();
    await placeWater(actor);
    await next(actor);
    await actor.type(screen.getByLabelText('Nombre', { exact: false }), 'Tomar agua');
    await next(actor);
    const calendar = await screen.findByRole('radio', { name: /De calendario/ });
    expect(calendar).toHaveAttribute('aria-disabled', 'true');
  });

  it('asks to confirm a month day above 28 before saving', async () => {
    const { user: actor } = renderForm();
    await placeWater(actor);
    await next(actor);
    await actor.type(screen.getByLabelText('Nombre', { exact: false }), 'Tomar agua');
    await next(actor, 2);
    await actor.click(screen.getByRole('button', { name: 'Mensual' }));
    await actor.click(screen.getByRole('radio', { name: 'Días del mes' }));
    await actor.click(screen.getByRole('button', { name: '1' }));
    await actor.click(screen.getByRole('button', { name: '31' }));
    await next(actor, 3);
    await actor.click(await screen.findByRole('button', { name: 'Crear hábito' }));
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
    await placeWater(actor);
    await next(actor);
    await actor.type(screen.getByLabelText('Nombre', { exact: false }), 'Tomar agua');
    await next(actor, 5);
    await actor.click(await screen.findByRole('button', { name: 'Crear hábito' }));
    expect(
      await screen.findByText('Ya tienes un hábito con ese nombre en esta subcategoría.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Ponle nombre')).toBeInTheDocument();
  });

  it('creates an "Otro" subcategory and picks it', async () => {
    const { user: actor } = renderForm();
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
    expect(await screen.findByText('Ponle nombre')).toBeInTheDocument();
  });

  it('offers the existing label when the name is taken', async () => {
    const { user: actor } = renderForm();
    await placeWater(actor);
    await actor.click(await screen.findByRole('button', { name: 'Crear etiqueta' }));
    await actor.type(screen.getByLabelText('Nombre de la etiqueta', { exact: false }), 'Mañana');
    await actor.click(screen.getByRole('button', { name: 'Crear' }));
    expect(await screen.findByText('Ya tienes una etiqueta con ese nombre.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Usar la existente' })).toBeInTheDocument();
  });

  it('offers to resume the draft left on this device', async () => {
    const [health] = example<LifeAreaTree[]>('getLifeAreaTree');
    const water = health?.categories[0]?.subcategories[0] as Subcategory;
    await saveDraft({ draft: { ...newDraft(water, 'cop'), title: 'Agua a medias' }, step: 3 });
    const { user: actor } = renderForm();
    expect(await screen.findByText(/Agua a medias/)).toBeInTheDocument();
    await actor.click(screen.getByRole('button', { name: 'Seguir' }));
    expect(await screen.findByText('Paso 4 de 7')).toBeInTheDocument();
  });

  it('asks the times of a weekly habit first and explains its amounts with them', async () => {
    const { user: actor } = renderForm();
    expect(await screen.findByRole('heading', { name: 'Elige la categoría' })).toBeInTheDocument();
    await placeWater(actor);
    await next(actor);
    await actor.type(screen.getByLabelText('Nombre', { exact: false }), 'Tomar agua');
    await next(actor, 2);
    expect(screen.queryByRole('group', { name: 'Veces por semana' })).toBeNull();
    await actor.click(screen.getByRole('button', { name: 'Semanal' }));
    const times = screen.getByText('Veces por semana');
    expect(
      times.compareDocumentPosition(screen.getByText('Días')) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await actor.click(screen.getByRole('button', { name: 'Una vez más' }));
    await next(actor);
    expect(
      await screen.findByText(/^4 veces por semana\. Cada vez, con .+ es tu objetivo\.$/),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Mínimo cada vez', { exact: false })).toBeInTheDocument();
    expect(screen.getByLabelText('Objetivo cada vez', { exact: false })).toBeInTheDocument();
    await next(actor, 2);
    expect(await screen.findByRole('heading', { name: 'Cada vez' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Cada día' })).toBeNull();
  });

  /** `/me` without the consent until a PATCH gives it; `fail` refuses that many PATCHes first. */
  function withoutConsent(fail = 0) {
    let consent = false;
    let failures = fail;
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
  }

  it('gives the withdrawn sensitive data consent in place and goes on creating', async () => {
    withoutConsent(1);
    const { user: actor } = renderForm();
    expect(await screen.findByText('Autorización de datos sensibles retirada')).toBeInTheDocument();
    await placeWater(actor);
    await next(actor);
    await actor.type(screen.getByLabelText('Nombre', { exact: false }), 'Tomar agua');
    await next(actor, 5);
    await actor.click(await screen.findByRole('button', { name: 'Crear hábito' }));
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

  it('gives the consent from its notice without creating anything', async () => {
    withoutConsent();
    const { user: actor } = renderForm();
    await actor.click(await screen.findByRole('button', { name: 'Autorizar' }));
    const dialog = await screen.findByRole('alertdialog');
    await actor.click(within(dialog).getByRole('button', { name: 'Autorizar' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(screen.queryByText('Autorización de datos sensibles retirada')).toBeNull();
    expect(screen.getByTestId('path')).toHaveTextContent('/habits/new');
    expect(created).toBeUndefined();
  });
});
