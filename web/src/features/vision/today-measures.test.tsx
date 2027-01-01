import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  recordMeasureLocally,
  type TodayMeasure,
  withReading,
} from '@/features/vision/measure-writes';
import { groupTodayMeasures, isRecordedThisWeek } from '@/features/vision/today-measure-groups';
import { TodayMeasures } from '@/features/vision/today-measures';
import { mergeReadings } from '@/features/vision/use-measure-detail';
import { example } from '@/mocks/examples';
import { objectiveReadings, resetMockMeasures } from '@/mocks/measure-store';
import { http, problem } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { db, wipeLocalData } from '@/shared/offline/db';
import { runSync } from '@/shared/offline/sync-engine';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();
const [weight] = example<components['schemas']['Today']>('getToday').measures;
const MONDAY = '2026-11-09';
/** Renders the section once its area has its name: until then its rows are drawn again. */
const group = async (today: string) => {
  const rendered = renderUi(<TodayMeasures measures={[weight!]} today={today} weekRule={0} />);
  await screen.findByRole('button', { name: 'Salud' });
  return rendered;
};

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${MONDAY}T15:00:00Z`) });
  localStorage.removeItem('kairo.todayGroups');
  await wipeLocalData();
  mockSession.signedIn = true;
  resetMockMeasures();
});

describe('the measures of Today (flow 27)', () => {
  it('shows on any day, by area, with how many have a value this week', async () => {
    await group('2026-11-10');
    expect(
      screen.getByRole('region', { name: 'Mediciones de tus objetivos · 0 de 1 esta semana' }),
    ).toBeInTheDocument();
    const area = screen.getByRole('button', { name: 'Salud', expanded: true });
    // The colour of the area goes in a dot before its name.
    expect(area.closest('[data-group]')?.querySelector('[data-color="green"]')).not.toBeNull();
    expect(
      screen.getByText(/^58.000 gramos el 2 de noviembre · objetivo 62.000 gramos$/),
    ).toBeInTheDocument();
  });

  it('counts a value from the first day of the week of the person', () => {
    const last = (last_date: string | null) => ({ last_date });
    const monday = { today: '2026-11-10', weekRule: 0 } as const;
    expect(isRecordedThisWeek(last(MONDAY), monday)).toBe(true);
    expect(isRecordedThisWeek(last('2026-11-08'), monday)).toBe(false);
    expect(isRecordedThisWeek(last('2026-11-08'), { ...monday, weekRule: 6 })).toBe(true);
    expect(isRecordedThisWeek(last(null), monday)).toBe(false);
  });

  it('puts areas and measures in alphabetical order', () => {
    const row = (title: string, area: TodayMeasure['area']) => ({
      ...weight!,
      objective: title,
      title,
      area,
    });
    const names: Record<string, string> = { health: 'Salud', money: 'Dinero' };
    const areas = groupTodayMeasures(
      [row('Pulso', 'health'), row('Deuda', 'money'), row('Ánimo', 'health')],
      { week: { today: MONDAY, weekRule: 0 }, areaName: (key) => names[key], locale: 'es' },
    );
    expect(areas.map((area) => [area.name, area.measures.map((item) => item.title)])).toEqual([
      ['Dinero', ['Deuda']],
      ['Salud', ['Ánimo', 'Pulso']],
    ]);
  });

  it('takes no value on another day, neither in its row nor in its detail (R1)', async () => {
    const { user } = renderUi(
      <TodayMeasures measures={[weight!]} today={MONDAY} weekRule={0} when="past" />,
    );
    await screen.findByRole('button', { name: 'Salud' });
    const row = screen.getByRole('button', { name: `Anotar valor: ${weight!.title}` });
    expect(row).toHaveAttribute('aria-disabled', 'true');
    expect(row).toHaveAccessibleDescription(/^Ya no se puede registrar/);
    await user.click(screen.getByRole('button', { name: weight!.title }));
    const dialog = await screen.findByRole('dialog', { name: weight!.title });
    expect(within(dialog).getByRole('button', { name: 'Anotar valor' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('records a value on this device and syncs it once', async () => {
    const { user } = await group(MONDAY);
    await user.click(screen.getByRole('button', { name: `Anotar valor: ${weight!.title}` }));
    const sheet = await screen.findByRole('dialog');
    const value = within(sheet).getByRole('textbox', { name: /^Valor/ });
    await user.clear(value);
    await user.type(value, '59000');
    await user.click(within(sheet).getByRole('button', { name: /Guardar/ }));
    await waitFor(async () => expect(await db.outbox.count()).toBe(1));
    await runSync();
    expect(await db.outbox.count()).toBe(0);
    expect(objectiveReadings.filter((row) => row.objective === weight!.objective)).toMatchObject([
      { value: 59_000, local_date: MONDAY },
    ]);
  });

  it('keeps one value per day, the last one', async () => {
    const reading = { objective: weight!.objective, local_date: MONDAY, note: '' };
    await recordMeasureLocally({ ...reading, value: 59 });
    await recordMeasureLocally({ ...reading, value: 60 });
    expect(await db.objective_readings.toArray()).toMatchObject([{ value: 60 }]);
    expect(await db.outbox.count()).toBe(1);
  });

  it('never goes back to a value of an earlier day', () => {
    const reading = { objective: weight!.objective, value: 57 };
    expect(withReading([weight!], { ...reading, local_date: '2026-10-01' })[0]?.value).toBe(58_000);
    expect(withReading([weight!], { ...reading, local_date: MONDAY })[0]).toMatchObject({
      value: 57,
      last_date: MONDAY,
    });
  });
});

describe('the detail of a measure of Today (flow 27)', () => {
  type Reading = components['schemas']['ObjectiveReading'];
  const reading = (local_date: string, value: number, note: string | null = null): Reading => ({
    id: `${weight!.objective.slice(0, -2)}${local_date.slice(-2)}`,
    objective: weight!.objective,
    local_date,
    value,
    note,
    created_at: `${local_date}T12:00:00Z`,
    updated_at: `${local_date}T12:00:00Z`,
  });
  const serve = (...rows: Reading[]) =>
    server.use(http.get('/objectives/{id}/readings', () => HttpResponse.json(rows)));
  const open = async () => {
    const { user } = await group(MONDAY);
    const title = screen.getByRole('button', { name: weight!.title });
    await user.click(title);
    return { user, title, dialog: await screen.findByRole('dialog', { name: weight!.title }) };
  };
  const history = async () => {
    const opened = await open();
    await opened.user.click(within(opened.dialog).getByRole('tab', { name: 'Historial' }));
    return opened;
  };
  beforeEach(() =>
    server.use(
      http.get('/objectives/{id}', () =>
        HttpResponse.json({
          ...example<components['schemas']['Objective']>('getObjective'),
          id: weight!.objective,
          deadline: '2026-12-31',
        }),
      ),
    ),
  );
  afterEach(() => vi.restoreAllMocks());

  it('says where it comes from, with its value, target, deadline and objective', async () => {
    const { title, dialog } = await open();
    expect(title).toHaveAccessibleDescription('Ver el detalle');
    const inside = within(dialog);
    expect(inside.getByText(/^Es un objetivo de tu Visión/)).toBeInTheDocument();
    expect(await inside.findByText('31 de diciembre de 2026')).toBeInTheDocument();
    expect(inside.getByText('58.000 gramos')).toBeInTheDocument();
    expect(inside.getByText('Anotado el 2 de noviembre de 2026')).toBeInTheDocument();
    expect(inside.getByText('62.000 gramos')).toBeInTheDocument();
    expect(inside.getByRole('link', { name: 'Ver el objetivo' })).toHaveAttribute(
      'href',
      `/vision/objectives/${weight!.objective}`,
    );
  });

  it('lists the values, newest first, with the one still on this device', async () => {
    serve(reading('2026-11-02', 58_000, 'En ayunas'), reading('2026-10-26', 57_500));
    await recordMeasureLocally({
      objective: weight!.objective,
      local_date: MONDAY,
      value: 59_000,
      note: '',
    });
    const { dialog } = await history();
    const list = await within(dialog).findByRole('list', { name: 'Valores registrados' });
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((row) => row.querySelector('[data-part=value]')?.textContent),
    ).toEqual(['59.000 gramos', '58.000 gramos', '57.500 gramos']);
    expect(within(list).getByText('En ayunas')).toBeInTheDocument();
  });

  it('shows six values a page', async () => {
    serve(...[7, 6, 5, 4, 3, 2, 1].map((day) => reading(`2026-10-0${day}`, 50_000 + day)));
    const { user, dialog } = await history();
    const list = await within(dialog).findByRole('list', { name: 'Valores registrados' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(6);
    expect(within(list).getByText('7 de octubre de 2026')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Página 2' }));
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(within(list).getByText('1 de octubre de 2026')).toBeInTheDocument();
  });

  it('says in words that there are no values yet', async () => {
    serve();
    const { dialog } = await history();
    expect(await within(dialog).findByText(/^Todavía no has anotado valores/)).toBeInTheDocument();
  });

  it('says that the values did not load, and loads them again', async () => {
    server.use(
      http.get('/objectives/{id}/readings', () =>
        HttpResponse.json(problem(500, 'server_error', 'Server error'), { status: 500 }),
      ),
    );
    const { user, dialog } = await history();
    expect(await within(dialog).findByText('No pudimos cargar esta parte')).toBeInTheDocument();
    expect(within(dialog).queryByText(/^Todavía no has anotado/)).toBeNull();
    serve(reading('2026-11-02', 58_000));
    await user.click(within(dialog).getByRole('button', { name: /Reintentar/ }));
    expect(
      await within(dialog).findByRole('list', { name: 'Valores registrados' }),
    ).toBeInTheDocument();
  });

  it('shows the values of the device without a connection, and says so', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await recordMeasureLocally({
      objective: weight!.objective,
      local_date: MONDAY,
      value: 59_000,
      note: '',
    });
    const { dialog } = await history();
    expect(await within(dialog).findByText('59.000 gramos')).toBeInTheDocument();
    expect(within(dialog).getByText(/^Sin conexión solo ves/)).toBeInTheDocument();
  });

  it('closes before the sheet of a value opens, and gives the focus back to the title', async () => {
    const { user, title, dialog } = await open();
    await user.click(within(dialog).getByRole('button', { name: 'Anotar valor' }));
    const sheet = await screen.findByRole('dialog', { name: /^(?!Ganar masa muscular$)/ });
    expect(screen.getAllByRole('dialog')).toEqual([sheet]);
    await user.click(within(sheet).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(title).toHaveFocus());
  });

  it('keeps one value per day, the one of the device', () => {
    const rows = [
      { local_date: '2026-11-02', value: 1 },
      { local_date: MONDAY, value: 2 },
    ];
    expect(mergeReadings(rows, [{ local_date: MONDAY, value: 3 }])).toEqual([
      { local_date: MONDAY, value: 3 },
      { local_date: '2026-11-02', value: 1 },
    ]);
  });
});
