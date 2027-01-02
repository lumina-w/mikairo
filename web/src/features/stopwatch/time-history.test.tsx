import { dismissToast, Toaster } from '@mikairo/ui';
import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StopwatchPage } from '@/features/stopwatch/stopwatch-page';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { addDaysLocal, todayIn } from '@/shared/lib/dates';
import { db, wipeLocalData } from '@/shared/offline/db';
import { expectNoAxeViolations } from '@/test/axe';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

type Habit = components['schemas']['Habit'];
type HabitLog = components['schemas']['HabitLog'];

const server = setupMockServer();
const read: Habit = {
  ...example<Habit>('getHabit'),
  id: '1d6e7f8a-9b0c-4d1e-8f2a-3b4c5d6e7f80',
  title: 'Leer',
  unit: 'minutes',
  extra_unit: null,
  repeatable: true,
  serving: null,
  moments: null,
};
const guitar: Habit = {
  ...read,
  id: '2e7f8a9b-0c1d-4e2f-9a3b-4c5d6e7f8091',
  title: 'Guitarra',
  unit: 'times',
  extra_unit: 'minutes',
};
const localToday = todayIn('America/Bogota');

/** A log of `daysAgo` days ago; the later its `minute`, the newer it is. */
function logOf(habit: Habit, daysAgo: number, patch: Partial<HabitLog> = {}, minute = 0) {
  const day = addDaysLocal(localToday, -daysAgo);
  const at = `${day}T15:${String(minute).padStart(2, '0')}:00.000Z`;
  const log: HabitLog = {
    id: crypto.randomUUID(),
    habit: habit.id,
    local_date: day,
    value: 10,
    extra_value: null,
    moment: null,
    source: 'manual',
    note: null,
    client_created_at: at,
    is_deleted: false,
    created_at: at,
    updated_at: at,
    ...patch,
  };
  return log;
}

function Address() {
  const { pathname, search } = useLocation();
  return <output aria-label="Dirección">{`${pathname}${search}`}</output>;
}

const renderPage = (route = '/stopwatch?view=past') =>
  renderUi(
    <>
      <Routes>
        <Route path="/stopwatch" element={<StopwatchPage />} />
        <Route path="*" element={null} />
      </Routes>
      <Address />
      <Toaster label="Notificaciones" />
    </>,
    { route },
  );
type User = ReturnType<typeof renderPage>['user'];

const history = () => screen.findByRole('region', { name: 'Historial' });
const rowsOf = (list: HTMLElement) => within(list).getAllByRole('listitem');

async function filterBySource(user: User, source: string) {
  await user.click(screen.getByRole('button', { name: /^Filtrar/ }));
  const dialog = await screen.findByRole('dialog', { name: 'Filtrar' });
  await user.click(within(dialog).getByRole('combobox', { name: /^Origen/ }));
  await user.click(await screen.findByRole('option', { name: source }));
  await user.keyboard('{Escape}');
  await user.click(within(dialog).getByRole('button', { name: 'Aplicar' }));
}

async function openTime(user: User, name: RegExp) {
  await user.click(within(await history()).getByRole('button', { name }));
  return screen.findByRole('dialog');
}

beforeEach(async () => {
  dismissToast();
  await wipeLocalData();
  mockSession.signedIn = true;
  await db.habits.bulkPut([read, guitar]);
  server.use(http.get('/today', () => HttpResponse.json(example('getToday'))));
});
afterEach(() => void vi.restoreAllMocks());

describe('History of the stopwatch (flow 09)', { timeout: 20000 }, () => {
  it('keeps the tab in the address', async () => {
    const { user } = renderPage('/stopwatch');
    const tab = await screen.findByRole('tab', { name: 'Historial' });
    expect(screen.getByRole('tab', { name: 'Cronómetro' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await user.click(tab);
    expect(screen.getByLabelText('Dirección')).toHaveTextContent('/stopwatch?view=past');
    expect(await history()).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /^Tiempos de hoy/ })).toBeNull();

    await user.click(screen.getByRole('tab', { name: 'Cronómetro' }));
    expect(screen.getByLabelText('Dirección')).toHaveTextContent(/^\/stopwatch$/);
  });

  it('lists the times before today, the newest first, without deleted ones', async () => {
    await db.habit_logs.bulkPut([
      logOf(read, 0, { value: 50 }),
      logOf(read, 2, { value: 30 }),
      logOf(guitar, 1, { value: 3, extra_value: 15, source: 'stopwatch' }),
      logOf(read, 1, { value: 20 }, 5),
      logOf(read, 3, { value: 40, is_deleted: true }),
    ]);
    const { container } = renderPage();
    const rows = rowsOf(await history());
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent(/Leer.*Manual.*20 min/);
    expect(rows[1]).toHaveTextContent(/Guitarra.*Cronómetro.*15 min/);
    expect(rows[2]).toHaveTextContent(/Leer.*30 min/);
    expect(screen.getByText('3 registros')).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('shows ten a page, and goes back to the first one when it filters', async () => {
    await db.habit_logs.bulkPut(
      Array.from({ length: 12 }, (_, index) =>
        logOf(read, index + 1, { source: index === 0 ? 'stopwatch' : 'manual' }),
      ),
    );
    const { user } = renderPage();
    const list = await history();
    expect(rowsOf(list)).toHaveLength(10);
    await user.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(rowsOf(list)).toHaveLength(2);

    await filterBySource(user, 'Cronómetro');
    expect(rowsOf(list)).toHaveLength(1);
    expect(screen.getByText('1 registro')).toBeInTheDocument();
  });

  it('says when there is no time yet, and when the filter finds none', async () => {
    const { user } = renderPage();
    expect(
      await screen.findByText('Aquí verás los tiempos de días anteriores.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Filtrar/ })).toBeNull();

    await db.habit_logs.put(logOf(read, 1));
    await screen.findByText('1 registro');
    await filterBySource(user, 'Cronómetro');
    expect(screen.getByText('No hay tiempos con ese origen.')).toBeInTheDocument();
  });

  it('edits a time and keeps its day, its source and what the sheet does not ask', async () => {
    const log = logOf(guitar, 2, { value: 3, extra_value: 15, source: 'stopwatch' });
    await db.habit_logs.put(log);
    const { user } = renderPage();
    const detail = await openTime(user, /Guitarra/);
    expect(within(detail).getByRole('link', { name: 'Ver el hábito' })).toHaveAttribute(
      'href',
      `/habits/${guitar.id}`,
    );
    await user.click(within(detail).getByRole('button', { name: 'Editar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Editar registro: Guitarra' });
    expect(within(sheet).getByRole('textbox', { name: /Cantidad/ })).toHaveValue('3');
    await user.click(within(sheet).getByRole('button', { name: 'Sumar un minuto' }));
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Registro actualizado.')).toBeInTheDocument();
    expect(await db.habit_logs.toArray()).toMatchObject([
      { id: log.id, local_date: log.local_date, value: 3, extra_value: 16, source: 'stopwatch' },
    ]);
    expect(await db.outbox.toArray()).toMatchObject([{ entity: 'habit_log', op: 'upsert' }]);
  });

  it('reads and saves an amount of dollars as it is typed, not in cents', async () => {
    const saving: Habit = { ...guitar, unit: 'money', currency: 'usd' };
    await db.habits.put(saving);
    await db.habit_logs.put(logOf(saving, 1, { value: 1250, extra_value: 15 }));
    const { user } = renderPage();
    const detail = await openTime(user, /Guitarra/);
    await user.click(within(detail).getByRole('button', { name: 'Editar' }));
    const sheet = await screen.findByRole('dialog', { name: /^Editar registro/ });
    const amount = within(sheet).getByRole('textbox', { name: /Cantidad/ });
    expect(amount).toHaveValue('12,5');
    await user.clear(amount);
    await user.type(amount, '20,75');
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }));
    await waitFor(async () =>
      expect(await db.habit_logs.toArray()).toMatchObject([{ value: 2075, extra_value: 15 }]),
    );
  });

  it('reads and saves an amount of pesos as it is stored', async () => {
    const saving: Habit = { ...guitar, unit: 'money', currency: 'cop' };
    await db.habits.put(saving);
    await db.habit_logs.put(logOf(saving, 1, { value: 12000, extra_value: 15 }));
    const { user } = renderPage();
    const detail = await openTime(user, /Guitarra/);
    await user.click(within(detail).getByRole('button', { name: 'Editar' }));
    const sheet = await screen.findByRole('dialog', { name: /^Editar registro/ });
    const amount = within(sheet).getByRole('textbox', { name: /Cantidad/ });
    expect(amount).toHaveValue('12000');
    await user.clear(amount);
    await user.type(amount, '20000');
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }));
    await waitFor(async () =>
      expect(await db.habit_logs.toArray()).toMatchObject([{ value: 20000, extra_value: 15 }]),
    );
  });

  it('deletes a time', async () => {
    await db.habit_logs.put(logOf(read, 1));
    const { user } = renderPage();
    const detail = await openTime(user, /Leer/);
    await user.click(within(detail).getByRole('button', { name: 'Eliminar' }));
    expect(await screen.findByText('Registro eliminado.')).toBeInTheDocument();
    expect(
      await screen.findByText('Aquí verás los tiempos de días anteriores.'),
    ).toBeInTheDocument();
    expect(await db.outbox.toArray()).toMatchObject([{ entity: 'habit_log', op: 'delete' }]);
  });

  it('says that a delete failed, and keeps the time', async () => {
    await db.habit_logs.put(logOf(read, 1));
    const { user } = renderPage();
    const detail = await openTime(user, /Leer/);
    vi.spyOn(db.outbox, 'put').mockRejectedValue(new Error('full'));
    await user.click(within(detail).getByRole('button', { name: 'Eliminar' }));
    expect(await screen.findByText(/^No pudimos eliminar el registro/)).toBeInTheDocument();
    expect(screen.queryByText('Registro eliminado.')).toBeNull();
    expect(rowsOf(await history())).toHaveLength(1);
  });

  it('keeps the times of an archived habit, to delete but not to edit', async () => {
    await db.habits.clear();
    await db.habits.put({ ...read, status: 'archived' });
    await db.habit_logs.put(logOf(read, 1));
    const { user } = renderPage();
    const detail = await openTime(user, /Leer/);
    const edit = within(detail).getByRole('button', { name: 'Editar' });
    expect(edit).toHaveAttribute('aria-disabled', 'true');
    expect(edit).toHaveAccessibleDescription(/^El hábito está archivado/);
    expect(within(detail).getByRole('button', { name: 'Eliminar' })).not.toHaveAttribute(
      'aria-disabled',
    );
    await user.keyboard('{Escape}');

    // With no habit to time now, the first tab invites to create one.
    await user.click(screen.getByRole('tab', { name: 'Cronómetro' }));
    expect(screen.getByText('Aún no tienes hábitos para medir')).toBeInTheDocument();
  });
});
