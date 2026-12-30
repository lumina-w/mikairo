import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { recordMeasureLocally, withReading } from '@/features/vision/measure-writes';
import { groupTodayMeasures, isRecordedThisWeek } from '@/features/vision/today-measure-groups';
import { TodayMeasures } from '@/features/vision/today-measures';
import { example } from '@/mocks/examples';
import { objectiveReadings, resetMockMeasures } from '@/mocks/measure-store';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { db, wipeLocalData } from '@/shared/offline/db';
import { runSync } from '@/shared/offline/sync-engine';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

setupMockServer();
const [weight] = example<components['schemas']['Today']>('getToday').measures;
const MONDAY = '2026-11-09';
const group = (today: string) =>
  renderUi(<TodayMeasures measures={[weight!]} today={today} weekRule={0} />);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${MONDAY}T15:00:00Z`) });
  localStorage.removeItem('kairo.todayGroups');
  await wipeLocalData();
  mockSession.signedIn = true;
  resetMockMeasures();
});

describe('the measures of Today (flow 27)', () => {
  it('shows on any day, by area, with how many have a value this week', async () => {
    group('2026-11-10');
    expect(
      screen.getByRole('region', { name: 'Mediciones de tus objetivos · 0 de 1 esta semana' }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Salud', expanded: true })).toBeInTheDocument();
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
    const row = (title: string, area: string) => ({ ...weight!, objective: title, title, area });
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

  it('records a value on this device and syncs it once', async () => {
    const { user } = group(MONDAY);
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
