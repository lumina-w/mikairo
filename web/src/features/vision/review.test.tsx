import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Review, ReviewInput, ReviewItem } from '@/features/vision/use-review';
import { ReviewPage } from '@/features/vision/review-page';
import { VisionPage } from '@/features/vision/vision-page';
import { example } from '@/mocks/examples';
import { resetMockVision } from '@/mocks/handlers/vision';
import { http, problem } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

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

const open = (route = '/vision/review/2027/1') =>
  renderUi(
    <Routes>
      <Route path="/vision" element={<VisionPage />} />
      <Route path="/vision/review/:year/:quarter" element={<ReviewPage />} />
    </Routes>,
    { route },
  );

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

describe('the quarterly review (flow 25)', () => {
  it('spreads what is missing with its amounts in sight, then goes on to the next', async () => {
    const sent = answer();
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Empezar la revisión' }));
    expect(await screen.findByText('Objetivo 1 de 2')).toBeInTheDocument();
    expect(screen.getByText(/Terminó en 400\.000.*de 600\.000/)).toBeInTheDocument();
    const save = () => screen.getByRole('button', { name: 'Guardar decisión' });
    expect(save()).toHaveAccessibleDescription('Elige qué sigue con el objetivo.');
    expect(screen.queryByRole('radio', { name: 'Marcar como logrado' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Ajustarlo' }));
    const spread = screen.getByRole('radio', { name: 'Repartir lo que falta' });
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
    expect(screen.queryByRole('radio', { name: 'Ponerme al día' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Pasarlo a otro trimestre' }));
    await user.click(screen.getByRole('combobox', { name: /^Trimestre/ }));
    await user.click(await screen.findByRole('option', { name: 'Tercer trimestre' }));
    await user.click(screen.getByRole('button', { name: 'Guardar decisión' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ missing: 'copy_text', target_period_start: '2027-07-01' });
  });

  it('moves the pending tasks to a later checkpoint', async () => {
    answer();
    const moved = vi.fn();
    server.use(
      http.post('/checkpoints/{id}/tasks/move', async ({ params, request }) => {
        moved(params.id, await request.json());
        return HttpResponse.json(example('moveCheckpointTasks'));
      }),
    );
    const { user } = open(`/vision/review/2027/1?objective=${guitar.objective.id}`);
    await user.click(await screen.findByRole('button', { name: 'Mover a otra etapa' }));
    const dialog = await screen.findByRole('dialog', { name: 'Mover tareas pendientes' });
    await user.click(within(dialog).getByRole('button', { name: 'Mover' }));
    await waitFor(() =>
      expect(moved).toHaveBeenCalledWith(guitar.later[0]!.checkpoint.id, {
        tasks: [guitar.pending_tasks[0]!.id],
      }),
    );
  });

  it('offers to achieve, drop or leave in the last quarter', async () => {
    vi.setSystemTime(new Date('2028-01-05T15:00:00Z'));
    answer({ ...base, quarter: 4, period_start: '2027-10-01', period_end: '2027-12-31' });
    open(`/vision/review/2027/4?objective=${guitar.objective.id}`);
    expect(await screen.findByRole('radio', { name: 'Dejarlo como está' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Marcar como logrado' })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Ajustarlo' })).not.toBeInTheDocument();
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

  it('invites to it from the vision while something is left to decide', async () => {
    const { user } = open('/vision');
    expect(await screen.findByText('Primer trimestre: revisa tu visión')).toBeInTheDocument();
    expect(screen.getByText(/^0 de 1 objetivos decididos/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Empezar la revisión' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Revisión del trimestre' }),
    ).toBeInTheDocument();
  });
});
