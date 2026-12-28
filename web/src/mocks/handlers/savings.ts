import { HttpResponse } from 'msw';
import { figuresOf, type SavingsPlanRow } from '@/features/savings/savings-math';
import { fillMockCheckpoints, mockObjective } from '@/mocks/handlers/vision';
import { http, problem } from '@/mocks/http';
import {
  dropMockMovements,
  mockPlan,
  mockSavings,
  mockToday,
  movementsOf,
  saveMockMovement,
  savingsMovements,
  savingsPlans,
} from '@/mocks/savings-store';
import type { components } from '@/shared/api/schema.gen';

type Schemas = components['schemas'];
const MAX_PLANS = 5;

const refuse = (status: number, code: Schemas['ErrorCode'], title: string) =>
  HttpResponse.json(problem(status, code, title), { status }) as never;
const missing = () => refuse(404, 'not_found', 'Not found');

function answer(objective: string, status = 200) {
  const found = mockObjective(objective);
  return found ? (HttpResponse.json(mockSavings(found), { status }) as never) : missing();
}

function planFrom(objective: Schemas['Objective'], body: Schemas['SavingsPlanPreview']) {
  const now = new Date().toISOString();
  const today = mockToday();
  const row: SavingsPlanRow = {
    id: crypto.randomUUID(),
    objective: objective.id,
    name: body.name,
    total: body.total,
    starting_amount: body.starting_amount ?? 0,
    first_day: objective.first_day > today ? objective.first_day : today,
    deadline: body.deadline ?? objective.deadline,
    frequency: body.frequency,
    day: body.day,
    created_at: now,
    updated_at: now,
  };
  return row;
}

export const savingsHandlers = [
  http.get('/objectives/{id}/savings-plans', ({ params }) => answer(params.id)),
  http.post('/objectives/{id}/savings-plans', async ({ params, request }) => {
    const objective = mockObjective(params.id);
    if (!objective) return missing();
    const plans = savingsPlans.get(objective.id) ?? [];
    if (plans.length >= MAX_PLANS)
      return refuse(422, 'savings_limit_reached', 'Savings plan limit reached');
    const body = await request.json();
    savingsPlans.set(objective.id, [...plans, planFrom(objective, body)]);
    if (body.fill_checkpoints) fillMockCheckpoints(objective.id);
    return answer(objective.id, 201);
  }),
  http.post('/objectives/{id}/savings-plans/preview', async ({ params, request }) => {
    const objective = mockObjective(params.id);
    if (!objective) return missing();
    const plan = planFrom(objective, await request.json());
    const plans = [...(savingsPlans.get(objective.id) ?? []), plan];
    const { contribution, periods_left, due_on } = figuresOf(
      plan,
      objective.currency ?? 'cop',
      0,
      [],
      mockToday(),
    );
    const { checkpoints } = mockSavings(objective, plans);
    return HttpResponse.json({ contribution, periods_left, due_on, checkpoints });
  }),
  http.post('/objectives/{id}/savings-plans/checkpoints', ({ params }) => {
    fillMockCheckpoints(params.id);
    return answer(params.id);
  }),
  http.patch('/savings-plans/{id}', async ({ params, request }) => {
    const found = mockPlan(params.id);
    if (!found) return missing();
    Object.assign(found.plan, await request.json());
    return answer(found.objective);
  }),
  http.delete('/savings-plans/{id}', ({ params }) => {
    const found = mockPlan(params.id);
    if (!found) return missing();
    savingsPlans.set(
      found.objective,
      (savingsPlans.get(found.objective) ?? []).filter((plan) => plan.id !== found.plan.id),
    );
    dropMockMovements((row) => row.plan === found.plan.id);
    return answer(found.objective);
  }),
  http.get('/savings-plans/{id}/movements', ({ params }) =>
    HttpResponse.json(movementsOf(params.id)),
  ),
  http.post('/savings-plans/{id}/movements', async ({ params, request }) => {
    const body = await request.json();
    const row = saveMockMovement({
      id: crypto.randomUUID(),
      plan: params.id,
      note: null,
      ...body,
    });
    return row
      ? HttpResponse.json(row, { status: 201 })
      : refuse(422, 'savings_balance_negative', 'Not enough saved');
  }),
  http.delete('/savings-movements/{id}', ({ params }) => {
    if (!savingsMovements.some((row) => row.id === params.id)) return missing();
    dropMockMovements((row) => row.id === params.id);
    return new HttpResponse(null, { status: 204 }) as never;
  }),
];
