import { screen, waitFor } from '@testing-library/react';
import { http as rawHttp, HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { env } from '@/app/env/env';
import { HabitEditPage } from '@/features/habits/habit-edit/habit-edit-page';
import type { Habit, HabitUpdate } from '@/features/habits/use-habits';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();
const base = example<Habit>('getHabit');

function Where() {
  const location = useLocation();
  return <output data-testid="path">{location.pathname}</output>;
}

let habit: Habit;
let bodies: HabitUpdate[];

function renderEdit() {
  return renderUi(
    <>
      <Routes>
        <Route path="/habits/:id/edit" element={<HabitEditPage />} />
        <Route path="*" element={null} />
      </Routes>
      <Where />
    </>,
    { route: `/habits/${base.id}/edit` },
  );
}

beforeEach(() => {
  mockSession.signedIn = true;
  bodies = [];
  habit = { ...base, title: 'Tomar agua' };
  server.use(
    http.get('/habits/{id}', () => HttpResponse.json(habit)),
    http.patch('/habits/{id}', async ({ request }) => {
      const body = await request.json();
      bodies.push(body);
      habit = { ...habit, ...(body.title ? { title: body.title } : {}) };
      return HttpResponse.json(habit);
    }),
  );
});

const titleField = () => screen.findByLabelText('Nombre', { exact: false });

describe('the habit edit (flow 07)', { timeout: 20000 }, () => {
  it('shows the fixed fields read-only and sends only what changed', async () => {
    const { user } = renderEdit();
    const title = await titleField();
    expect(title).toHaveValue('Tomar agua');
    expect(screen.getByRole('heading', { name: 'No cambian' })).toBeInTheDocument();
    expect(screen.getByText('Hidratación')).toBeInTheDocument();
    await user.clear(title);
    await user.type(title, 'Beber agua');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent(`/habits/${base.id}`));
    expect(bodies).toEqual([
      { title: 'Beber agua', month_days_confirmed: false, updated_at: base.updated_at },
    ]);
  });

  it('keeps the changes on screen when the habit changed elsewhere', async () => {
    // The contract types `current` as an empty object, so this answer goes through plain MSW.
    server.use(
      rawHttp.patch(`${env.apiBaseUrl}/habits/:id`, () =>
        HttpResponse.json(
          {
            ...problem(409, 'stale_update', 'Stale'),
            current: { ...habit, title: 'Agua', updated_at: '2026-12-22T15:00:00Z' },
          },
          { status: 409 },
        ),
      ),
    );
    const { user } = renderEdit();
    const title = await titleField();
    await user.clear(title);
    await user.type(title, 'Beber agua');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(await screen.findByText('El hábito cambió en otro dispositivo')).toBeInTheDocument();
    expect(title).toHaveValue('Beber agua');
  });

  it('says a habit to quit cannot raise its limit', async () => {
    server.use(
      http.patch('/habits/{id}', () =>
        HttpResponse.json(
          problem(400, 'validation_error', 'Invalid', {
            minimum: [{ code: 'limit_cannot_increase', message: 'No' }],
          }),
          { status: 400 },
        ),
      ),
    );
    const { user } = renderEdit();
    const title = await titleField();
    await user.type(title, 's');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(
      await screen.findByText('En un hábito para dejar, el límite no puede subir.'),
    ).toBeInTheDocument();
  });
});
