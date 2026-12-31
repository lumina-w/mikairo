import { screen, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { GoalCard, type GoalLook } from '@/features/goals/goal-card';
import { GoalMeasureInfo } from '@/features/goals/goal-measure-info';
import type { Goal, GoalMetric } from '@/features/goals/use-goals';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();

/** The month of December 2026 of the contract example, half way by default. */
const TODAY = '2026-12-16';
const base = example<Goal[]>('listGoals')[0]!;
const goalWith = (patch: Partial<Goal> = {}): Goal => ({ ...structuredClone(base), ...patch });
const metricWith = (patch: Partial<GoalMetric>): GoalMetric => ({
  ...structuredClone(base.metrics[0]!),
  title: 'Libros',
  unit: 'times',
  start_value: 0,
  minimum: 3,
  target: 4,
  current_value: 2,
  ...patch,
});
const open = (goal: Goal, today = TODAY) =>
  renderUi(<GoalMeasureInfo goal={goal} today={today} />);
const region = (name: string) => screen.getByRole('region', { name });

beforeEach(async () => {
  await wipeLocalData();
  mockSession.signedIn = true;
});

describe('the explanation of a goal (flow 14, decisions 1 to 5)', () => {
  it('says the minimum approves it, whatever its progress', () => {
    open(
      goalWith({
        progress_pct: 60,
        expected_pct: 57,
        metrics: [
          metricWith({}),
          metricWith({ id: 'met', title: 'Capítulos', current_value: 3, reached_minimum: true }),
        ],
      }),
    );
    const approval = region('Cómo se aprueba esta meta');
    expect(
      within(approval).getByText('Va en 2 veces · mínimo 3 veces · objetivo 4 veces'),
    ).toBeVisible();
    expect(within(approval).getByText('Falta')).toBeVisible();
    expect(within(approval).getByText('Cumple')).toBeVisible();
    expect(screen.getByText(/^Se aprueba si todas sus métricas llegan a su mínimo/)).toBeVisible();
    const progress = region('Cómo se calcula el avance');
    expect(within(progress).getByText(/^60\s%$/)).toBeVisible();
    expect(within(progress).getByText(/^57\s%$/)).toBeVisible();
    expect(screen.queryByText(/^Aparece Atrasada/)).not.toBeInTheDocument();
  });

  it('says why it is behind', () => {
    open(goalWith({ progress_pct: 10, expected_pct: 50 }));
    expect(screen.getByText(/^Aparece Atrasada porque .* más de 10 puntos/)).toBeVisible();
  });

  it('reads a metric that goes down, and one with no value yet', () => {
    open(
      goalWith({
        metrics: [
          metricWith({
            direction: 'down',
            start_value: 9,
            minimum: 5,
            target: 2,
            current_value: 7,
          }),
          metricWith({ id: 'empty', title: 'Capítulos', current_value: null }),
        ],
      }),
    );
    expect(
      screen.getByText('Va en 7 veces · mínimo: bajar a 5 veces · objetivo: bajar a 2 veces'),
    ).toBeVisible();
    expect(screen.getByText(/^Sin valor todavía · mínimo 3 veces/)).toBeVisible();
  });

  it('names the habit a value comes from', async () => {
    const habit = example<components['schemas']['Habit']>('getHabit');
    server.use(http.get('/habits/:id', () => HttpResponse.json({ ...habit, title: 'Leer' })));
    open(
      goalWith({
        metrics: [
          metricWith({}),
          metricWith({
            id: 'process',
            title: 'Lectura diaria',
            kind: 'process',
            process_source: 'habit_compliance',
            habit: habit.id,
            unit: 'percent',
          }),
        ],
      }),
    );
    const source = region('De dónde sale cada valor');
    expect(within(source).getByText('Lo registras tú.')).toBeVisible();
    expect(await within(source).findByText(/^Sale del hábito Leer:/)).toBeVisible();
  });

  it('says when it closes and what the server pays or takes', async () => {
    open(goalWith());
    const closing = region('Al cerrar');
    expect(within(closing).getByText('31 de diciembre')).toBeVisible();
    expect(within(closing).getByText(/tienes hasta el 3 de enero/)).toBeVisible();
    expect(await within(closing).findByRole('img', { name: 'Ganas 100 monedas' })).toBeVisible();
    expect(within(closing).getByRole('img', { name: 'Pierdes 200 monedas' })).toBeVisible();
  });

  it('leaves the progress out before it starts, and the pace once it has to be closed', () => {
    const { unmount } = open(goalWith(), '2026-11-30');
    expect(screen.queryByRole('region', { name: 'Cómo se calcula el avance' })).toBeNull();
    expect(screen.queryByText('Falta')).not.toBeInTheDocument();
    unmount();
    open(goalWith(), '2027-01-01');
    expect(within(region('Cómo se calcula el avance')).getAllByRole('listitem')).toHaveLength(1);
  });

  it('tells how a closed goal ended, with its coins', () => {
    open(goalWith({ status: 'failed', coins: -200, metrics: [metricWith({})] }));
    const result = region('Cómo quedó esta meta');
    expect(within(result).getByText('No cumplió')).toBeVisible();
    expect(within(result).getByText(/^Quedó en 2 veces/)).toBeVisible();
    expect(screen.getByRole('img', { name: '200 monedas descontadas' })).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Al cerrar' })).not.toBeInTheDocument();
  });

  it('calls a quarter an objective', () => {
    open(goalWith({ horizon: 'quarterly' }));
    expect(region('Cómo se aprueba este objetivo')).toBeVisible();
  });
});

it.each<GoalLook>(['cards', 'list'])('opens from the info button of a goal (%s)', async (look) => {
  const nothing = () => undefined;
  const { user } = renderUi(
    <ul>
      <GoalCard
        goal={goalWith()}
        parentTitle={undefined}
        today={TODAY}
        online
        headingLevel={3}
        look={look}
        onOpen={nothing}
        onRecord={nothing}
        onClose={nothing}
        onError={nothing}
      />
    </ul>,
  );
  await user.click(screen.getByRole('button', { name: `Cómo se mide ${base.title}` }));
  expect(await screen.findByRole('region', { name: 'Cómo se aprueba esta meta' })).toBeVisible();
});
