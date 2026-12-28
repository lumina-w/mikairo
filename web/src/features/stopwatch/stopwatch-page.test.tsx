import { dismissToast, Toaster } from '@mikairo/ui';
import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { StopwatchPage } from '@/features/stopwatch/stopwatch-page';
import type { StopwatchRun } from '@/features/stopwatch/stopwatch-time';
import type { components } from '@/shared/api/schema.gen';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { addDaysLocal, todayIn } from '@/shared/lib/dates';
import { db, wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';
import { expectNoAxeViolations } from '@/test/axe';

type Habit = components['schemas']['Habit'];

const server = setupMockServer();
const water = example<Habit>('getHabit');
const read: Habit = {
  ...water,
  id: '1d6e7f8a-9b0c-4d1e-8f2a-3b4c5d6e7f80',
  title: 'Leer',
  unit: 'minutes',
  repeatable: false,
  serving: null,
  sort_order: 1,
};
const guitar: Habit = {
  ...water,
  id: '2e7f8a9b-0c1d-4e2f-9a3b-4c5d6e7f8091',
  title: 'Guitarra',
  unit: 'times',
  extra_unit: 'minutes',
  repeatable: true,
  moments: ['morning', 'evening'],
  serving: null,
  sort_order: 2,
};
const localToday = todayIn('America/Bogota');

function renderStopwatch(route = '/stopwatch') {
  return renderUi(
    <>
      <Routes>
        <Route path="/stopwatch" element={<StopwatchPage />} />
        <Route path="*" element={null} />
      </Routes>
      <Toaster label="Notificaciones" />
    </>,
    { route },
  );
}

const runEntries = async () =>
  (await db.outbox.where('entity').equals('stopwatch_run').toArray()).map((entry) => entry.data);

async function openRun(patch: Partial<StopwatchRun> = {}): Promise<StopwatchRun> {
  const started = new Date(Date.now() - 23 * 60_000).toISOString();
  const run: StopwatchRun = {
    id: '9a8b7c6d-5e4f-4a3b-9c2d-1e0f9a8b7c6d',
    habit: read.id,
    local_date: localToday,
    started_at: started,
    paused_at: null,
    paused_seconds: 0,
    status: 'running',
    stopped_at: null,
    measured_minutes: null,
    confirmed_minutes: null,
    log: null,
    created_at: started,
    updated_at: started,
    ...patch,
  };
  await db.stopwatch_runs.put(run);
  return run;
}

beforeEach(async () => {
  dismissToast();
  await wipeLocalData();
  mockSession.signedIn = true;
  await db.habits.bulkPut([water, read, guitar]);
  server.use(http.get('/today', () => HttpResponse.json(example('getToday'))));
});

describe('Stopwatch (flow 09)', { timeout: 20000 }, () => {
  it('lists only the free habits counted in minutes and asks for one before starting', async () => {
    renderStopwatch();
    const picker = await screen.findByRole('radiogroup', { name: 'Hábito a medir' });
    expect(within(picker).getByRole('radio', { name: /Leer/ })).toBeInTheDocument();
    expect(within(picker).getByRole('radio', { name: /Guitarra/ })).toBeInTheDocument();
    expect(within(picker).queryByRole('radio', { name: /Drink water/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Iniciar' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('waits for the start day of a habit that has not begun, and says which one', async () => {
    const future: Habit = { ...read, start_date: addDaysLocal(localToday, 3) };
    await db.habits.put(future);
    const { user } = renderStopwatch(`/stopwatch?habit=${read.id}`);
    const startButton = await screen.findByRole('button', { name: 'Iniciar' });
    expect(startButton).toHaveAttribute('aria-disabled', 'true');
    expect(startButton).toHaveAccessibleDescription(/^Este hábito empieza el \d+ de /);
    await user.click(startButton);
    expect(await runEntries()).toEqual([]);

    await db.habits.put({ ...future, start_date: localToday });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Iniciar' })).not.toHaveAttribute('aria-disabled'),
    );
  });

  it('starts the habit Today sent, then pauses and resumes it offline', async () => {
    const { user, container } = renderStopwatch(`/stopwatch?habit=${read.id}`);
    await user.click(await screen.findByRole('button', { name: 'Iniciar' }));
    await screen.findByRole('button', { name: 'Pausar' });
    expect(await runEntries()).toEqual([
      expect.objectContaining({ habit: read.id, status: 'running', local_date: localToday }),
    ]);
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: 'Pausar' }));
    await screen.findByRole('button', { name: 'Reanudar' });
    expect((await db.stopwatch_runs.toArray())[0]).toMatchObject({ status: 'paused' });

    await user.click(screen.getByRole('button', { name: 'Reanudar' }));
    await screen.findByRole('button', { name: 'Pausar' });
    const [run] = await db.stopwatch_runs.toArray();
    expect(run).toMatchObject({ status: 'running', paused_at: null });
    // One entry per run: the outbox keeps the latest state.
    expect(await runEntries()).toHaveLength(1);
  });

  it('stops with the measured minutes and logs them on the start day', async () => {
    await openRun();
    const { user } = renderStopwatch();
    await user.click(await screen.findByRole('button', { name: 'Detener' }));
    const sheet = await screen.findByRole('dialog', { name: 'Registrar el tiempo' });
    expect(within(sheet).getByText('Mediste 23 minutos de Leer.')).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: 'Sumar un minuto' }));
    await user.type(within(sheet).getByRole('textbox', { name: /Nota/ }), 'Dos capítulos');
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }));

    await waitFor(async () =>
      expect(await runEntries()).toEqual([
        expect.objectContaining({
          status: 'stopped',
          confirmed_minutes: 24,
          log_id: expect.any(String) as string,
          note: 'Dos capítulos',
          value: null,
        }),
      ]),
    );
    const [entry] = await runEntries();
    expect(await db.habit_logs.get(entry!.log_id as string)).toMatchObject({
      habit: read.id,
      local_date: localToday,
      value: 24,
      source: 'stopwatch',
    });
    expect(await db.outbox.where('entity').equals('habit_log').count()).toBe(0);
    expect(await screen.findByText('Registraste 24 minutos de Leer.')).toBeInTheDocument();
    expect(await screen.findByRole('radiogroup', { name: 'Hábito a medir' })).toBeInTheDocument();
  });

  it('asks for the main value when the minutes are the extra unit', async () => {
    await openRun({ habit: guitar.id });
    const { user } = renderStopwatch();
    await user.click(await screen.findByRole('button', { name: 'Detener' }));
    const sheet = await screen.findByRole('dialog', { name: 'Registrar el tiempo' });
    await user.type(within(sheet).getByRole('textbox', { name: /Cantidad/ }), '3');
    await user.click(within(sheet).getByRole('button', { name: 'Noche' }));
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }));
    await waitFor(async () =>
      expect(await runEntries()).toEqual([
        expect.objectContaining({ confirmed_minutes: 23, value: 3, moment: 'evening' }),
      ]),
    );
    const [entry] = await runEntries();
    expect(await db.habit_logs.get(entry!.log_id as string)).toMatchObject({
      value: 3,
      extra_value: 23,
    });
  });

  it('discards the run only after confirming', async () => {
    await openRun();
    const { user } = renderStopwatch();
    await user.click(await screen.findByRole('button', { name: 'Descartar' }));
    const dialog = await screen.findByRole('alertdialog', { name: '¿Descartar el cronómetro?' });
    await user.click(within(dialog).getByRole('button', { name: 'Descartar' }));
    await waitFor(async () =>
      expect(await runEntries()).toEqual([expect.objectContaining({ status: 'discarded' })]),
    );
    expect(await db.habit_logs.count()).toBe(0);
  });

  it('blocks a habit that already has its one log of the day', async () => {
    await db.habit_logs.put({
      id: '7c6d5e4f-3a2b-4c1d-8e9f-0a1b2c3d4e5f',
      habit: read.id,
      local_date: localToday,
      value: 10,
      extra_value: null,
      moment: null,
      source: 'manual',
      note: null,
      client_created_at: new Date().toISOString(),
      is_deleted: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    renderStopwatch(`/stopwatch?habit=${read.id}`);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Iniciar' })).toHaveAttribute(
        'aria-disabled',
        'true',
      ),
    );
  });

  it('says so when there is no habit to time', async () => {
    await db.habits.clear();
    await db.habits.put(water);
    renderStopwatch();
    expect(await screen.findByText('Aún no tienes hábitos para medir')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear hábito' })).toBeInTheDocument();
  });
});
