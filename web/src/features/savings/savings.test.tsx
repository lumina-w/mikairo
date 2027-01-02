import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { checkpointGoalDraft } from '@/features/goals/checkpoint-goal';
import { metricProblems } from '@/features/goals/goal-draft';
import { localSavings } from '@/features/savings/local-savings';
import { newPlanDraft, planBody, planProblem } from '@/features/savings/plan-draft';
import { recordLocally } from '@/features/savings/savings-movements';
import { SavingsPlanPage } from '@/features/savings/savings-plan-page';
import { isUpToDate } from '@/features/savings/today-saving-groups';
import { TodaySavings } from '@/features/savings/today-savings';
import { formatMoney } from '@/features/savings/savings-text';
import { withSaved } from '@/features/savings/use-savings';
import { ObjectiveDetailPage } from '@/features/vision/objective-detail-page';
import { example } from '@/mocks/examples';
import { resetMockVision } from '@/mocks/handlers/vision';
import { http } from '@/mocks/http';
import { resetMockSavings, savingsMovements, savingsPlans } from '@/mocks/savings-store';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { db, wipeLocalData } from '@/shared/offline/db';
import { runSync } from '@/shared/offline/sync-engine';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';
import { trailOf } from '@/test/trail';

const server = setupMockServer();
type Schemas = components['schemas'];
const guitar = example<Schemas['Objective']>('getObjective');
const NOW = new Date('2027-01-20T15:00:00Z');
const plan: Schemas['SavingsPlanSync'] = {
  id: 'a1c2e3f4-0516-4273-8495-a6b7c8d9e0f1',
  objective: guitar.id,
  name: 'Guitarra',
  total: 2_400_000,
  starting_amount: 0,
  first_day: '2027-01-01',
  deadline: '2027-12-31',
  frequency: 'monthly',
  day: 15,
  created_at: '2027-01-01T12:00:00Z',
  updated_at: '2027-01-01T12:00:00Z',
};
const plain = (text: string | null) => (text ?? '').replace(/\u00a0/g, ' ');
const says = (pattern: RegExp) => (_text: string, node: Element | null) =>
  node?.children.length === 0 && pattern.test(plain(node.textContent));

const pages = (
  <Routes>
    <Route path="/vision/objectives/:id" element={<ObjectiveDetailPage />} />
    <Route path="/vision/objectives/:id/savings/:planId" element={<SavingsPlanPage />} />
  </Routes>
);
const detail = `/vision/objectives/${guitar.id}`;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  await wipeLocalData();
  mockSession.signedIn = true;
  resetMockVision();
  resetMockSavings();
});

describe('savings plans (flow 24)', () => {
  it('says where the page of a plan is, each step a link', async () => {
    savingsPlans.set(guitar.id, [plan]);
    renderUi(pages, { route: `${detail}/savings/${plan.id}` });
    expect(await trailOf()).toEqual([
      ['Visión', '/vision'],
      ['2027', '/vision?year=2027'],
      [guitar.title, detail],
      ['Guitarra', `${detail}/savings/${plan.id}`],
    ]);
  });

  it('creates a plan after showing what it asks for and fills the checkpoints', async () => {
    const { user } = renderUi(pages, { route: detail });
    await user.click(await screen.findByRole('button', { name: 'Crear plan de ahorro' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo plan de ahorro' });
    expect(within(dialog).getByRole('spinbutton', { name: /^Total/ })).toHaveValue(2_400_000);
    await user.type(within(dialog).getByRole('textbox', { name: /^Nombre/ }), 'Guitarra');
    await user.click(within(dialog).getByRole('button', { name: 'Siguiente' }));
    expect(within(dialog).getByText('Paso 2 de 3: Cuándo')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Siguiente' }));
    // What it asks for shows before it can be saved.
    expect(await within(dialog).findByText(says(/al mes$/))).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole('checkbox', {
        name: 'Usar estos montos en los objetivos por periodo',
      }),
    );
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByRole('link', { name: /^Guitarra/ })).toBeInTheDocument();
    expect(savingsPlans.get(guitar.id)).toHaveLength(1);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    // The values are no longer typed.
    expect(screen.queryByRole('button', { name: /Añadir valor/ })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Actualizar objetivos por periodo' }),
    ).not.toBeInTheDocument();
  });

  it('contributes from the page of the plan, shows it at once and syncs it', async () => {
    savingsPlans.set(guitar.id, [{ ...plan }]);
    const { user } = renderUi(pages, { route: `${detail}/savings/${plan.id}` });
    await user.click(await screen.findByRole('button', { name: 'Aportar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Aportar a Guitarra' });
    expect(within(sheet).getByRole('textbox', { name: /^Monto/ })).toHaveValue('200000');
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText(says(/^Ya aportaste este mes/))).toBeInTheDocument();
    expect(await db.outbox.count()).toBe(1);
    await runSync();
    expect(savingsMovements).toMatchObject([{ plan: plan.id, amount: 200_000 }]);
    expect(await db.outbox.count()).toBe(0);
  });

  it('takes money out and deletes a movement from the page of the plan', async () => {
    savingsPlans.set(guitar.id, [{ ...plan, starting_amount: 300_000 }]);
    const { user } = renderUi(pages, { route: `${detail}/savings/${plan.id}` });
    expect(await screen.findByRole('heading', { level: 1, name: 'Guitarra' })).toBeInTheDocument();
    expect(await screen.findByText('Aún no hay movimientos.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retirar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Retirar de Guitarra' });
    await user.type(within(sheet).getByRole('textbox', { name: /^Monto/ }), '100000');
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText(/ de 20\d\d · Sin sincronizar$/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Eliminar el movimiento/ }));
    expect(await screen.findByText('Aún no hay movimientos.')).toBeInTheDocument();
    expect(await db.outbox.count()).toBe(0);
  });

  it('shows ten movements a page and leaves the last page once it is empty', async () => {
    savingsPlans.set(guitar.id, [{ ...plan }]);
    for (let day = 1; day <= 11; day += 1)
      await recordLocally({
        plan: plan.id,
        amount: 10_000 * day,
        local_date: `2027-01-${String(day).padStart(2, '0')}`,
        note: '',
      });
    const { user } = renderUi(pages, { route: `${detail}/savings/${plan.id}` });
    const first = await screen.findByRole('list', { name: 'Movimientos' });
    expect(within(first).getAllByRole('listitem')).toHaveLength(10);
    expect(within(first).queryByText(says(/^10\.000 COP$/))).not.toBeInTheDocument();
    const pagination = screen.getByRole('navigation', { name: 'Páginas de movimientos' });
    await user.click(within(pagination).getByRole('button', { name: 'Página 2' }));
    const last = screen.getByRole('list', { name: 'Movimientos' });
    expect(within(last).getAllByRole('listitem')).toHaveLength(1);
    expect(within(last).getByText(says(/^10\.000 COP$/))).toBeInTheDocument();
    expect(within(last).getByText(/^1 de enero de 2027/)).toBeInTheDocument();
    await user.click(within(last).getByRole('button', { name: /^Eliminar el movimiento/ }));
    await waitFor(() =>
      expect(
        within(screen.getByRole('list', { name: 'Movimientos' })).getAllByRole('listitem'),
      ).toHaveLength(10),
    );
    // One page is left, so there is nothing to page through.
    expect(
      screen.queryByRole('navigation', { name: 'Páginas de movimientos' }),
    ).not.toBeInTheDocument();
  });

  it('filters the movements once there are contributions and withdrawals', async () => {
    savingsPlans.set(guitar.id, [{ ...plan, starting_amount: 300_000 }]);
    const row = { plan: plan.id, note: '' };
    await recordLocally({ ...row, amount: 50_000, local_date: '2027-01-02' });
    await recordLocally({ ...row, amount: -20_000, local_date: '2027-01-03' });
    const { user } = renderUi(pages, { route: `${detail}/savings/${plan.id}` });
    const list = await screen.findByRole('list', { name: 'Movimientos' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Filtrar' }));
    const dialog = await screen.findByRole('dialog', { name: 'Filtrar' });
    await user.click(within(dialog).getByRole('combobox', { name: /^Tipo/ }));
    await user.click(await screen.findByRole('option', { name: 'Retiros' }));
    await user.keyboard('{Escape}');
    await user.click(within(dialog).getByRole('button', { name: 'Aplicar' }));
    expect(screen.getByRole('button', { name: 'Tipo: Retiros' })).toBeInTheDocument();
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    await user.click(within(list).getByRole('button', { name: /^Eliminar el movimiento/ }));
    // Only contributions are left, so there is nothing to choose.
    expect(await screen.findByText(/^2 de enero de 2027/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Filtrar/ })).not.toBeInTheDocument();
  });

  it('edits a plan from its title line', async () => {
    savingsPlans.set(guitar.id, [{ ...plan }]);
    const { user } = renderUi(pages, { route: `${detail}/savings/${plan.id}` });
    await user.click(await screen.findByRole('button', { name: 'Editar' }));
    expect(
      await screen.findByRole('dialog', { name: 'Editar plan de ahorro' }),
    ).toBeInTheDocument();
  });

  it('deletes a plan and goes back to its objective without reading it again', async () => {
    savingsPlans.set(guitar.id, [{ ...plan }]);
    const { user } = renderUi(pages, { route: `${detail}/savings/${plan.id}` });
    await user.click(await screen.findByRole('button', { name: 'Más acciones' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Eliminar plan' }));
    const read = vi.fn();
    server.use(
      http.get('/savings-plans/{id}/movements', () => {
        read();
        return HttpResponse.json([]);
      }),
    );
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar plan' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: guitar.title }),
    ).toBeInTheDocument();
    expect(savingsPlans.get(guitar.id)).toEqual([]);
    expect(read).not.toHaveBeenCalled();
  });

  it('gives back a movement the server refuses and reports it', async () => {
    savingsPlans.set(guitar.id, [{ ...plan }]);
    const row = await recordLocally({
      plan: plan.id,
      amount: -5000,
      local_date: '2027-01-20',
      note: '',
    });
    expect(await db.savings_movements.get(row.id)).toBeDefined();
    await runSync();
    expect(await db.savings_movements.get(row.id)).toBeUndefined();
    expect(await db.sync_rejections.toArray()).toMatchObject([
      { entity: 'savings_movement', code: 'savings_balance_negative' },
    ]);
  });

  it('works out the plans from what was pulled to the device', async () => {
    await db.objectives.put(guitar);
    await db.savings_plans.put(plan);
    await recordLocally({ plan: plan.id, amount: 200_000, local_date: '2027-01-16', note: '' });
    const list = await localSavings(guitar.id, '2027-01-20', 0);
    expect(list?.plans[0]).toMatchObject({
      saved: 200_000,
      pending: 0,
      next_contribution: 200_000,
    });
  });

  it('records a contribution to any plan that runs from Today', async () => {
    const [line] = example<Schemas['Today']>('getToday').savings;
    const { user } = renderUi(
      <TodaySavings
        savings={line ? [line, { ...line, plan: 'p2', name: 'Estuche', amount: 0 }] : []}
        clock={{ today: '2027-01-20', weekRule: 0 }}
      />,
    );
    // The plans move under their area once its name loads.
    await screen.findByRole('button', { name: 'Ocio' });
    const group = screen.getByRole('region', { name: 'Ahorro · 1 de 2 al día' });
    expect(within(group).getByText(says(/^Guitarra: 200\.000 COP$/))).toBeInTheDocument();
    // Nothing is due in the other one, and it can still take money.
    expect(within(group).getByRole('button', { name: 'Aportar a Estuche' })).toBeInTheDocument();
    await user.click(within(group).getByRole('button', { name: 'Aportar a Guitarra' }));
    const sheet = await screen.findByRole('dialog', { name: 'Aportar a Guitarra' });
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }));
    await waitFor(async () => expect(await db.savings_movements.count()).toBe(1));
  });

  it('opens the detail of a plan from its title, with its movements, and contributes', async () => {
    savingsPlans.set(guitar.id, [{ ...plan }]);
    await recordLocally({ plan: plan.id, amount: 50_000, local_date: '2027-01-16', note: '' });
    const [line] = example<Schemas['Today']>('getToday').savings;
    const { user } = renderUi(
      <TodaySavings
        savings={line ? [{ ...line, plan: plan.id, objective: guitar.id }] : []}
        clock={{ today: '2027-01-20', weekRule: 0 }}
      />,
    );
    // The plans move under their area once its name loads.
    await screen.findByRole('button', { name: 'Ocio' });
    await user.click(screen.getByRole('button', { name: /^Guitarra: / }));
    const dialog = await screen.findByRole('dialog', { name: 'Guitarra' });
    expect(await within(dialog).findByText('31 de diciembre de 2027')).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'Ver detalle completo' })).toHaveAttribute(
      'href',
      `${detail}/savings/${plan.id}`,
    );
    await user.click(within(dialog).getByRole('tab', { name: 'Movimientos' }));
    expect(await within(dialog).findByText(/Sin sincronizar/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Aportar' }));
    expect(await screen.findByRole('dialog', { name: 'Aportar a Guitarra' })).toBeInTheDocument();
  });

  it.each([
    ['past', /^Ya no se puede registrar/],
    ['later', /^Todavía no se puede registrar/],
  ] as const)('takes no money on a %s day and says why (R1)', async (when, reason) => {
    const { user } = renderUi(
      <TodaySavings
        savings={example<Schemas['Today']>('getToday').savings}
        clock={{ today: '2027-01-20', weekRule: 0 }}
        when={when}
      />,
    );
    const button = screen.getByRole('button', { name: 'Aportar a Guitarra' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAccessibleDescription(reason);
    await user.click(button);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('takes a plan of Today as up to date when it asks for nothing by today', () => {
    const plan = (amount: number, due_on: string | null) => ({ amount, due_on });
    expect(isUpToDate(plan(0, '2027-01-15'), '2027-01-20')).toBe(true);
    expect(isUpToDate(plan(10, '2027-01-21'), '2027-01-20')).toBe(true);
    expect(isUpToDate(plan(10, '2027-01-20'), '2027-01-20')).toBe(false);
    expect(isUpToDate(plan(10, null), '2027-01-20')).toBe(true);
  });

  it('puts the plans of Today by area and objective, the nearest date first, and filters them', async () => {
    localStorage.removeItem('kairo.todayGroups');
    localStorage.removeItem('kairo.todayOrganize');
    const [line] = example<Schemas['Today']>('getToday').savings;
    const of = (
      name: string,
      area: Schemas['LifeAreaKey'],
      objective: string,
      due_on: string | null,
    ) => ({
      ...line!,
      plan: name,
      name,
      area,
      objective,
      objective_title: objective,
      due_on,
    });
    const { user } = renderUi(
      <TodaySavings
        savings={[
          of('Fondo', 'money', 'Ahorrar', '2027-03-01'),
          of('Vuelos', 'leisure', 'Viajar', '2027-02-01'),
          of('Hotel', 'leisure', 'Viajar', '2027-01-25'),
          of('Guitarra', 'leisure', 'Tocar', '2027-01-15'),
        ]}
        clock={{ today: '2027-01-20', weekRule: 0 }}
      />,
    );
    const leisure = await screen.findByRole('button', { name: 'Ocio' });
    expect(leisure).toHaveAccessibleDescription('2 de 3');
    // An area with nothing to put aside starts closed.
    await user.click(screen.getByRole('button', { name: 'Dinero' }));
    const plans = () =>
      screen
        .getAllByRole('button', { name: /^Aportar a / })
        .map((button) => button.getAttribute('aria-label')?.replace('Aportar a ', ''));
    expect(plans()).toEqual(['Guitarra', 'Hotel', 'Vuelos', 'Fondo']);

    await user.click(screen.getByRole('button', { name: 'Filtrar y organizar: Ahorro' }));
    await user.click(await screen.findByRole('combobox', { name: 'Estado' }));
    await user.click(screen.getByRole('option', { name: 'Por aportar' }));
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));
    await waitFor(() => expect(plans()).toEqual(['Guitarra']));
  });

  it('works out a plan of Today once a movement is recorded', () => {
    const [line] = example<Schemas['Today']>('getToday').savings;
    const after = (amount: number) => withSaved([line!], { plan: line!.plan, amount })[0];
    expect(after(50_000)).toMatchObject({ saved: 450_000, amount: 150_000, state: 'on_time' });
    expect(after(-50_000)).toMatchObject({ saved: 350_000, amount: 200_000 });
    expect(after(2_000_000)).toMatchObject({ amount: 0, state: 'complete' });
  });

  it('checks the draft in the order of the form', () => {
    const days = { firstDay: '2027-01-20', lastDay: '2027-12-31' };
    const draft = newPlanDraft(guitar, undefined, 'cop', '2027-01-20');
    expect(planProblem(draft, days)).toBe('name');
    const named = { ...draft, name: 'Fondo' };
    expect(planProblem({ ...named, total: '1.5' }, days)).toBe('total');
    expect(planProblem({ ...named, total: '10', starting: '10' }, days)).toBe('totalLow');
    expect(planProblem({ ...named, deadline: '2028-01-01' }, days)).toBe('deadline');
    expect(planProblem(named, days)).toBeUndefined();
    expect(planBody({ ...named, total: '1200', starting: '50' }, 'usd')).toMatchObject({
      total: 120_000,
      starting_amount: 5000,
    });
    expect(plain(formatMoney(120_050, 'usd', 'en'))).toBe('$1,200.50');
  });

  it('starts the goal of a checkpoint with what the savings still need (decision 9)', () => {
    const [checkpoint] = guitar.checkpoints;
    const draft = checkpointGoalDraft(
      { ...guitar, savings_plans: 1, current_value: 200_000 },
      { ...checkpoint!, expected_value: 600_000 },
    );
    expect(draft.metrics[0]).toMatchObject({ source: 'savings_total', target: '400000' });
    expect(metricProblems(draft.metrics[0]!)).toEqual([]);
    const dollars = checkpointGoalDraft(
      { ...guitar, currency: 'usd', savings_plans: 1, current_value: 20_000 },
      { ...checkpoint!, expected_value: 60_000 },
    );
    expect(dollars.metrics[0]).toMatchObject({ currency: 'usd', target: '400' });
  });
});
