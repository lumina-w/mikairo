import { screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CheckpointRoutinePage } from '@/features/routines/checkpoint-routine-page';
import { localRoutine } from '@/features/routines/local-routine';
import { RoutineBoard } from '@/features/routines/routine-board';
import { markLocally, mergeMarks } from '@/features/routines/routine-marks';
import { example } from '@/mocks/examples';
import { mockDb } from '@/mocks/handlers/habits';
import { resetMockVision } from '@/mocks/handlers/vision';
import { resetMockRoutines, routineVersions } from '@/mocks/routine-store';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { addDaysLocal, todayIn, weekStartFor } from '@/shared/lib/dates';
import { db, wipeLocalData } from '@/shared/offline/db';
import { runSync } from '@/shared/offline/sync-engine';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';
import { trailOf } from '@/test/trail';

setupMockServer();
type Schemas = components['schemas'];
const sample = example<Schemas['Routine']>('getCheckpointRoutine');
const goal = mockDb.goals.find((item) => item.status === 'active')!;
const owner = { kind: 'goal' as const, id: goal.id };
const today = todayIn('America/Bogota');
const monday = weekStartFor(today, 0);

function renderBoard(online = true, editableHabit = mockDb.habits[0]!.id) {
  return renderUi(
    <Routes>
      <Route
        path="*"
        element={
          <RoutineBoard
            owner={owner}
            habitIds={[editableHabit]}
            today={today}
            weekRule={0}
            online={online}
          />
        }
      />
    </Routes>,
    { route: '/' },
  );
}

/** The routine of the example hung from the goal, in force since `from`. */
function seed(from: string) {
  routineVersions.set(goal.id, [{ ...structuredClone(sample.current!), effective_from: from }]);
}

beforeEach(async () => {
  await wipeLocalData();
  mockSession.signedIn = true;
  resetMockVision();
  resetMockRoutines();
  routineVersions.delete(goal.id);
  await db.habits.bulkPut(mockDb.habits.map((habit) => ({ ...habit, schedule_days: null })));
  vi.restoreAllMocks();
});

describe('the weekly routine (flow 23)', () => {
  it('says where the page of a checkpoint is, each step a link', async () => {
    const objective = example<Schemas['Objective']>('getObjective');
    const checkpoint = objective.checkpoints.find((row) => !row.goal)!;
    const route = `/vision/objectives/${objective.id}/checkpoints/${checkpoint.id}/routine`;
    renderUi(
      <Routes>
        <Route
          path="/vision/objectives/:id/checkpoints/:checkpointId/routine"
          element={<CheckpointRoutinePage />}
        />
      </Routes>,
      { route },
    );
    expect(await trailOf()).toEqual([
      ['Visión', '/vision'],
      ['2027', '/vision?year=2027'],
      [objective.title, `/vision/objectives/${objective.id}`],
      [expect.stringMatching(/^Rutina: /), route],
    ]);
  });

  it('starts empty and adds a list for each chosen day', async () => {
    const { user } = renderBoard();
    await user.click(await screen.findByRole('button', { name: 'Añadir lista' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nueva lista' });
    expect(within(dialog).getByRole('button', { name: 'Guardar' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await user.click(within(dialog).getByRole('button', { name: /lunes/i }));
    await user.click(within(dialog).getByRole('button', { name: /jueves/i }));
    await user.type(within(dialog).getByRole('textbox', { name: /^Nombre/ }), 'Pierna');
    await user.type(
      within(dialog).getByRole('textbox', { name: /^Elementos/ }),
      'Sentadillas{Enter}Zancadas',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    await waitFor(() =>
      expect(
        routineVersions.get(goal.id)?.[0]?.lists.map((list) => [list.weekday, list.items.length]),
      ).toEqual([
        [1, 2],
        [4, 2],
      ]),
    );
    // The first version is corrected in place, so there is no other week to choose.
    expect(screen.queryByRole('radiogroup', { name: 'Qué semana ver' })).not.toBeInTheDocument();
  });

  it('ticks an item of the week without logging the habit', async () => {
    seed(addDaysLocal(monday, -7));
    const list = routineVersions.get(goal.id)![0]!.lists[0]!;
    const { user } = renderBoard();
    const day = addDaysLocal(monday, list.weekday - 1);
    await user.click((await screen.findAllByRole('button', { name: new RegExp(list.name) }))[0]!);
    const sheet = await screen.findByRole('dialog', { name: list.name });
    expect(within(sheet).getByText(/no registra el hábito/)).toBeInTheDocument();
    await user.click(within(sheet).getByRole('checkbox', { name: list.items[0]!.text }));
    await waitFor(async () => expect(await db.outbox.count()).toBe(1));
    expect((await db.outbox.toArray())[0]).toMatchObject({
      entity: 'routine_mark',
      data: { item: list.items[0]!.id, local_date: day, done: true },
    });
    expect(await db.habit_logs.count()).toBe(0);
    expect(within(sheet).getByRole('checkbox', { name: list.items[0]!.text })).toBeChecked();
  });

  it('keeps this week and edits the one that starts next', async () => {
    seed(addDaysLocal(monday, -7));
    const list = routineVersions.get(goal.id)![0]!.lists[0]!;
    const { user } = renderBoard();
    await user.click(await screen.findByRole('radio', { name: /^Desde el/ }));
    await user.click((await screen.findAllByRole('button', { name: new RegExp(list.name) }))[0]!);
    const dialog = await screen.findByRole('dialog', { name: 'Editar lista' });
    await user.click(within(dialog).getByRole('button', { name: 'Borrar lista' }));
    await waitFor(() => expect(routineVersions.get(goal.id)).toHaveLength(2));
    const [first, second] = routineVersions.get(goal.id)!;
    expect(first?.lists).toHaveLength(2);
    expect(second).toMatchObject({ effective_from: addDaysLocal(monday, 7) });
    expect(second?.lists).toHaveLength(1);
  });

  it('shows a past week read only', async () => {
    seed(addDaysLocal(monday, -7));
    const list = routineVersions.get(goal.id)![0]!.lists[0]!;
    const { user } = renderBoard();
    await user.click(await screen.findByRole('button', { name: 'Semana anterior' }));
    await screen.findByRole('button', { name: 'Ir a esta semana' });
    await user.click((await screen.findAllByRole('button', { name: new RegExp(list.name) }))[0]!);
    const sheet = await screen.findByRole('dialog', { name: list.name });
    expect(within(sheet).getAllByRole('checkbox')[0]).toHaveAttribute('aria-disabled', 'true');
  });

  it('offline, blocks adding a list', async () => {
    await db.goals.put({ ...goal, category: null, subgoal_of: null, sort_order: 0 });
    renderBoard(false);
    expect(await screen.findByRole('heading', { name: 'Arma tu semana típica' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Añadir lista' })).not.toBeInTheDocument();
  });
});

describe('the marks on this device', () => {
  const target = { routine: 'r', item: 'i', local_date: '2027-01-11' };

  it('are one per item and day, and take the id of the server', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    const first = await markLocally(target, true);
    const second = await markLocally(target, false);
    expect(second.id).toBe(first.id);
    expect(await db.outbox.count()).toBe(1);
    await runSync();
    expect(await db.outbox.count()).toBe(0);
    expect((await db.routine_marks.toArray()).map((mark) => mark.done)).toEqual([false]);
  });

  it('put the pending ones on top', () => {
    const base = { ...target, id: 'a', done: false, updated_at: '' };
    expect(mergeMarks([base], [{ ...base, id: 'b', done: true }])).toEqual([
      { ...base, id: 'b', done: true },
    ]);
  });
});

describe('the routine pulled to this device', () => {
  it('gives the version of each week', async () => {
    await db.goals.put({ ...goal, category: null, subgoal_of: null, sort_order: 0 });
    const lists = sample.current!.lists;
    const row = {
      checkpoint: null,
      goal: goal.id,
      lists,
      created_at: '2027-01-04T12:00:00Z',
      updated_at: '2027-01-04T12:00:00Z',
    };
    await db.routines.bulkPut([
      { ...row, id: 'old', effective_from: '2027-01-06' },
      { ...row, id: 'new', effective_from: '2027-01-18', lists: [] },
    ]);
    const week = await localRoutine(owner, '2027-01-13', '2027-01-13', 0);
    expect(week).toMatchObject({
      week_start: '2027-01-11',
      current: { id: 'old' },
      waiting: { id: 'new' },
      saves_on: null,
    });
    expect((await localRoutine(owner, '2027-01-20', '2027-01-13', 0))?.current?.id).toBe('new');
    expect((await localRoutine(owner, '2026-12-28', '2027-01-13', 0))?.current).toBeNull();
    expect(await localRoutine({ kind: 'goal', id: 'x' }, today, today, 0)).toBeNull();
  });
});
