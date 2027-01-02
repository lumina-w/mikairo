import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FormDialogHost } from '@/app/layout/form-dialog-host';
import { OpenForm } from '@/app/routing/open-form';
import type { Review, ReviewInput, ReviewItem } from '@/features/vision/use-review';
import { VisionPage } from '@/features/vision/vision-page';
import { example } from '@/mocks/examples';
import { resetMockVision } from '@/mocks/handlers/vision';
import { http, problem } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';

const server = setupMockServer();
const base = example<Review>('getVisionReview');
const guitar = base.objectives[0]!;
const other: ReviewItem = {
  ...guitar,
  objective: { ...guitar.objective, id: 'o2', title: 'Conocer el mar' },
  checkpoints: [],
  later: [],
  pending_tasks: [],
};

/** Answers a review that keeps what is decided and says what was sent. */
function answer(review: Review = { ...base, objectives: [guitar, other] }) {
  const sent: (ReviewInput & { id: string })[] = [];
  let current = review;
  server.use(
    http.get('/visions/{year}/reviews/{quarter}', () => HttpResponse.json(current)),
    http.put('/objectives/{id}/reviews/{quarter}', async ({ params, request }) => {
      const body = await request.json();
      sent.push({ id: params.id, ...body });
      const decision = {
        id: 'r1',
        objective: params.id,
        period_start: review.period_start,
        decision: body.decision,
        missing: body.missing ?? null,
        note: body.note ?? null,
        created_at: '2027-04-02T12:00:00Z',
        updated_at: '2027-04-02T12:00:00Z',
      };
      current = {
        ...current,
        objectives: current.objectives.map((item) =>
          item.objective.id === params.id ? { ...item, decision } : item,
        ),
      };
      return HttpResponse.json(current);
    }),
  );
  return sent;
}

function open(route = '/vision/review/2027/1') {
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
          {
            path: '/vision/review/:year/:quarter',
            element: <OpenForm over="/vision?year=:year" />,
          },
          { path: '*', element: null },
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

/** The window of the review; the page under it is out of reach while it is open. */
const reviewWindow = () => screen.findByRole('dialog', { name: 'Revisión del trimestre' });
const save = () => screen.getByRole('button', { name: 'Guardar decisión' });

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-04-02T15:00:00Z'));
  mockSession.signedIn = true;
  resetMockVision();
  await wipeLocalData();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('the quarterly review (flow 25)', { timeout: 20000 }, () => {
  it('opens over the vision of its year and closes back to it', async () => {
    answer({ ...base, reached: 3, missed: 1, objectives: [guitar, other] });
    const { user, router } = open();
    const dialog = within(await reviewWindow());
    expect(await dialog.findByText('Periodos logrados')).toBeInTheDocument();
    expect(dialog.getByText('3')).toBeInTheDocument();
    expect(dialog.getByText('Periodos no logrados')).toBeInTheDocument();
    expect(dialog.getByText(/^25\s?% esperado$/)).toBeInTheDocument();
    expect(dialog.getAllByText('Sin decidir')).toHaveLength(2);
    expect(router.state.location).toMatchObject({ pathname: '/vision', search: '?year=2027' });
    await user.click(dialog.getByRole('button', { name: 'Cerrar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(router.state.location).toMatchObject({ pathname: '/vision', search: '?year=2027' });
  });

  it('asks how to adjust as a second step, saves it and goes on to the next', async () => {
    const sent = answer();
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Empezar la revisión' }));
    expect(await screen.findByText('Objetivo 1 de 2')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Objetivo 1 de 2' })).toHaveFocus();
    expect(screen.getByText(/Terminó en 400\.000.*de 600\.000/)).toBeInTheDocument();
    expect(save()).toHaveAccessibleDescription('Elige qué sigue con el objetivo.');
    expect(screen.queryByRole('radio', { name: 'Marcar como logrado' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Ajustarlo' }));
    expect(screen.queryByRole('radio', { name: 'Repartir lo que falta' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Elegir cómo' }));
    const spread = await screen.findByRole('radio', { name: 'Repartir lo que falta' });
    expect(screen.getByRole('group', { name: 'Objetivo 1 de 2' })).toHaveFocus();
    expect(save()).toHaveAccessibleDescription('Elige cómo lo ajustas.');
    expect(spread).toHaveAccessibleDescription(/Segundo trimestre: 1\.067\.000/);
    expect(screen.getByRole('radio', { name: 'Ponerme al día' })).toHaveAccessibleDescription(
      /Segundo trimestre: 1\.200\.000/,
    );
    await user.click(spread);
    await user.click(save());
    expect(await screen.findByRole('heading', { name: 'Conocer el mar' })).toBeInTheDocument();
    expect(sent).toEqual([
      { id: guitar.objective.id, decision: 'adjust', missing: 'spread', note: null },
    ]);

    await user.click(screen.getByRole('radio', { name: 'Descartarlo' }));
    await user.type(screen.getByRole('textbox', { name: /^Nota/ }), 'Otro año');
    await user.click(save());
    expect(await screen.findByText('Revisión completa')).toBeInTheDocument();
    expect(sent[1]).toMatchObject({ decision: 'drop', missing: null, note: 'Otro año' });
    expect(screen.getByText('Ajustado')).toBeInTheDocument();
  });

  it('keeps the choice and the note between the steps of an objective', async () => {
    answer();
    const { user } = open(`/vision/review/2027/1?objective=${guitar.objective.id}`);
    await user.type(await screen.findByRole('textbox', { name: /^Nota/ }), 'Faltó tiempo');
    await user.click(screen.getByRole('radio', { name: 'Ajustarlo' }));
    await user.click(screen.getByRole('button', { name: 'Elegir cómo' }));
    await user.click(await screen.findByRole('button', { name: 'Atrás' }));
    expect(await screen.findByRole('textbox', { name: /^Nota/ })).toHaveValue('Faltó tiempo');
    expect(screen.getByRole('radio', { name: 'Ajustarlo' })).toBeChecked();
  });

  it('asks before it closes over an unsaved note', async () => {
    answer();
    const { user } = open(`/vision/review/2027/1?objective=${guitar.objective.id}`);
    await user.type(await screen.findByRole('textbox', { name: /^Nota/ }), 'Faltó tiempo');
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    const question = () => screen.findByRole('alertdialog', { name: '¿Descartar los cambios?' });
    await user.click(within(await question()).getByRole('button', { name: 'Seguir editando' }));
    expect(await screen.findByRole('textbox', { name: /^Nota/ })).toHaveValue('Faltó tiempo');
    // Another objective would lose it too.
    await user.click(screen.getByRole('button', { name: 'Dejar para después' }));
    await user.click(within(await question()).getByRole('button', { name: 'Descartar' }));
    expect(await screen.findByRole('heading', { name: 'Conocer el mar' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /^Nota/ })).toHaveValue('');
  });

  it('keeps the objective on screen in the history entry, which a reload keeps', async () => {
    answer();
    const { user, router } = open();
    await user.click(await screen.findByRole('link', { name: /^Conocer el mar/ }));
    expect(await screen.findByText('Objetivo 2 de 2')).toBeInTheDocument();
    expect(router.state.location.state).toMatchObject({
      form: '/vision/review/2027/1?objective=o2',
    });
    await user.click(screen.getByRole('button', { name: 'Ver resumen' }));
    expect(await screen.findByRole('button', { name: 'Empezar la revisión' })).toBeInTheDocument();
  });

  it('says why a decision was not saved and keeps it', async () => {
    answer();
    server.use(
      http.put('/objectives/{id}/reviews/{quarter}', () =>
        HttpResponse.json(problem(409, 'review_closed', 'Closed'), { status: 409 }),
      ),
    );
    const { user } = open(`/vision/review/2027/1?objective=${guitar.objective.id}`);
    await user.click(await screen.findByRole('radio', { name: 'Seguir igual' }));
    await user.click(save());
    expect(await screen.findByText('No se pudo guardar')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Seguir igual' })).toBeChecked();
  });

  it('takes the text of an achievement to a later quarter', async () => {
    const trip: ReviewItem = {
      ...other,
      objective: { ...other.objective, type: 'achievement', unit: null, currency: null },
      checkpoints: [
        {
          checkpoint: {
            ...guitar.checkpoints[0]!.checkpoint,
            expected_value: null,
            expected_text: 'Reserva confirmada',
            final_value: null,
          },
          result: 'missed',
          missing: null,
        },
      ],
    };
    const sent = answer({ ...base, objectives: [trip] });
    const { user } = open('/vision/review/2027/1?objective=o2');
    await user.click(await screen.findByRole('radio', { name: 'Ajustarlo' }));
    await user.click(screen.getByRole('button', { name: 'Elegir cómo' }));
    await user.click(await screen.findByRole('radio', { name: 'Pasarlo a otro trimestre' }));
    expect(screen.queryByRole('radio', { name: 'Ponerme al día' })).not.toBeInTheDocument();
    expect(save()).toHaveAccessibleDescription('Elige el trimestre.');
    await user.click(screen.getByRole('combobox', { name: /^Trimestre/ }));
    await user.click(await screen.findByRole('option', { name: 'Tercer trimestre' }));
    await user.click(save());
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ missing: 'copy_text', target_period_start: '2027-07-01' });
  });

  it('moves the pending tasks to a later checkpoint inside the window', async () => {
    answer();
    const moved = vi.fn();
    server.use(
      http.post('/checkpoints/{id}/tasks/move', async ({ params, request }) => {
        moved(params.id, await request.json());
        return HttpResponse.json(example('moveTasksToCheckpoint'));
      }),
    );
    const { user } = open(`/vision/review/2027/1?objective=${guitar.objective.id}`);
    await user.click(await screen.findByRole('button', { name: 'Mover a otro periodo' }));
    expect(
      await screen.findByRole('heading', { name: 'Mover tareas pendientes' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Mover' }));
    await waitFor(() =>
      expect(moved).toHaveBeenCalledWith(guitar.later[0]!.checkpoint.id, {
        tasks: [guitar.pending_tasks[0]!.id],
      }),
    );
    expect(await screen.findByRole('radio', { name: 'Seguir igual' })).toBeInTheDocument();
  });

  it('offers to achieve, drop or leave in the last quarter', async () => {
    vi.setSystemTime(new Date('2028-01-05T15:00:00Z'));
    answer({ ...base, quarter: 4, period_start: '2027-10-01', period_end: '2027-12-31' });
    const { user, router } = open(`/vision/review/2027/4?objective=${guitar.objective.id}`);
    expect(await screen.findByRole('radio', { name: 'Dejarlo como está' })).toBeInTheDocument();
    // It is not met, so achieving it says why it cannot be chosen.
    expect(screen.getByRole('radio', { name: 'Marcar como logrado' })).toHaveAccessibleDescription(
      /Todavía no se cumple: va en 17/,
    );
    expect(screen.queryByRole('radio', { name: 'Ajustarlo' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ver resumen' }));
    await user.click(await screen.findByRole('button', { name: 'Ver balance del año' }));
    expect(router.state.location.pathname).toBe('/vision/2027/balance');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('can only be read once its time is over', async () => {
    answer({ ...base, editable: false });
    open(`/vision/review/2027/1?objective=${guitar.objective.id}`);
    expect(await screen.findByText('Solo lectura')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /la revisión$/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('says that a quarter that has not ended has nothing to review', async () => {
    server.use(
      http.get('/visions/{year}/reviews/{quarter}', () =>
        HttpResponse.json(problem(422, 'review_not_open', 'Not open'), { status: 422 }),
      ),
    );
    open('/vision/review/2027/2');
    expect(await screen.findByText('No hay nada que revisar')).toBeInTheDocument();
    expect(screen.getByText(/se abre el día después/)).toBeInTheDocument();
  });

  it('offers to load it again when it fails', async () => {
    server.use(
      http.get('/visions/{year}/reviews/{quarter}', () =>
        HttpResponse.json(problem(500, 'server_error', 'Failed'), { status: 500 }),
      ),
    );
    const { user } = open();
    expect(await screen.findByText('No pudimos cargar la revisión.')).toBeInTheDocument();
    answer();
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('button', { name: 'Empezar la revisión' })).toBeInTheDocument();
  });

  it('invites to it from the vision while something is left to decide', async () => {
    const { user, router } = open('/vision');
    expect(await screen.findByText('Primer trimestre: revisa tu visión')).toBeInTheDocument();
    expect(screen.getByText(/^0 de 1 objetivos decididos/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Empezar la revisión' }));
    expect(await reviewWindow()).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/vision');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Empezar la revisión' })).toHaveFocus();
  });
});
