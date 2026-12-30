import { dismissToast, Toaster } from '@mikairo/ui';
import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StopwatchDialog } from '@/features/stopwatch/stopwatch-dialog';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { todayIn } from '@/shared/lib/dates';
import { db, wipeLocalData } from '@/shared/offline/db';
import { expectNoAxeViolations } from '@/test/axe';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

type Habit = components['schemas']['Habit'];

const server = setupMockServer();
const read: Habit = {
  ...example<Habit>('getHabit'),
  id: '1d6e7f8a-9b0c-4d1e-8f2a-3b4c5d6e7f80',
  title: 'Leer',
  unit: 'minutes',
  repeatable: false,
  serving: null,
};
const guitar: Habit = { ...read, id: '2e7f8a9b-0c1d-4e2f-9a3b-4c5d6e7f8091', title: 'Guitarra' };

function open(habit: Habit = read) {
  const onClose = vi.fn();
  const view = renderUi(
    <>
      <StopwatchDialog habit={habit} onClose={onClose} />
      <Toaster label="Notificaciones" />
    </>,
  );
  return { ...view, onClose };
}

const openRuns = () => db.stopwatch_runs.toArray();
const startedAgo = async (minutes: number) => {
  const [run] = await openRuns();
  await db.stopwatch_runs.put({
    ...run!,
    started_at: new Date(Date.now() - minutes * 60_000).toISOString(),
  });
};

beforeEach(async () => {
  dismissToast();
  await wipeLocalData();
  mockSession.signedIn = true;
  await db.habits.bulkPut([read, guitar]);
  server.use(http.get('/today', () => HttpResponse.json(example('getToday'))));
});

describe('the stopwatch over Today (flow 09)', { timeout: 20000 }, () => {
  it('starts, keeps running when closed, and shows the same run when it opens again', async () => {
    const first = open();
    const dialog = await screen.findByRole('dialog', { name: 'Cronómetro' });
    const start = await within(dialog).findByRole('button', { name: 'Iniciar' });
    await waitFor(() => expect(start).not.toHaveAttribute('aria-disabled', 'true'));
    await first.user.click(start);
    await within(dialog).findByRole('button', { name: 'Pausar' });
    await expectNoAxeViolations(document.body);
    await first.user.click(within(dialog).getByRole('button', { name: 'Cerrar' }));
    await waitFor(() => expect(first.onClose).toHaveBeenCalled());
    first.unmount();

    expect(await openRuns()).toMatchObject([{ habit: read.id, status: 'running' }]);
    await startedAgo(12);
    open();
    const again = await screen.findByRole('dialog', { name: 'Cronómetro' });
    expect(await within(again).findByRole('button', { name: 'Pausar' })).toBeInTheDocument();
    expect(within(again).getByText(/^12:0/)).toBeInTheDocument();
  });

  it('logs the measured time on today, asks for no other day, and closes', async () => {
    const { user, onClose } = open();
    const start = await screen.findByRole('button', { name: 'Iniciar' });
    await waitFor(() => expect(start).not.toHaveAttribute('aria-disabled', 'true'));
    await user.click(start);
    await screen.findByRole('button', { name: 'Pausar' });
    await startedAgo(23);
    await user.click(await screen.findByRole('button', { name: 'Detener' }));
    const sheet = await screen.findByRole('dialog', { name: /Leer|Guardar|Registrar/ });
    // The dialog steps aside: a sheet goes under a dialog, where nothing of it can be pressed.
    expect(screen.getAllByRole('dialog', { hidden: true })).toHaveLength(1);
    expect(document.querySelector('input[type="date"], input[type="time"]')).toBeNull();
    await user.click(within(sheet).getByRole('button', { name: /^(Guardar|Registrar)/ }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(await db.habit_logs.toArray()).toMatchObject([
      { habit: read.id, value: 23, local_date: todayIn('America/Bogota') },
    ]);
  });

  it('shows the open run of another habit and says so', async () => {
    const first = open(guitar);
    const start = await screen.findByRole('button', { name: 'Iniciar' });
    await waitFor(() => expect(start).not.toHaveAttribute('aria-disabled', 'true'));
    await first.user.click(start);
    await screen.findByRole('button', { name: 'Pausar' });
    first.unmount();
    open(read);
    expect(
      await screen.findByText(
        'Ya estás midiendo Guitarra. Regístralo o descártalo antes de medir Leer.',
      ),
    ).toBeInTheDocument();
  });
});
