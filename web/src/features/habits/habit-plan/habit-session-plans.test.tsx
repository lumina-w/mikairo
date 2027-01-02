import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HabitSessionPlans } from '@/features/habits/habit-plan/habit-session-plans';
import type { FocusSession } from '@/features/habits/use-habit-detail';
import { example } from '@/mocks/examples';
import { mockSession } from '@/mocks/state';
import { db, wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

setupMockServer();

const save = (statuses: FocusSession['status'][]) => {
  const [session] = example<{ results: FocusSession[] }>('listFocusSessions').results;
  if (!session) throw new Error('The contract lacks an example');
  return db.focus_sessions.bulkPut(
    statuses.map((status, index) => ({
      ...session,
      id: `s${index}`,
      habit: 'h1',
      status,
      is_deleted: false,
    })),
  );
};
const list = () => screen.findByRole('list', { name: 'Sesiones anteriores' });

beforeEach(() => {
  mockSession.signedIn = true;
});
afterEach(async () => {
  await wipeLocalData();
});

describe('the past sessions of a habit (flow 16)', () => {
  it('filters them by how they ended, the running and the abandoned ones left out', async () => {
    await save(['completed', 'completed', 'interrupted', 'in_progress', 'abandoned']);
    const { user } = renderUi(<HabitSessionPlans habitId="h1" title="Leer" />);
    const sessions = within(await list());
    expect(sessions.getAllByRole('link')).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: 'Filtrar' }));
    const filters = await screen.findByRole('dialog', { name: 'Filtrar' });
    await user.click(within(filters).getByRole('combobox', { name: /^Estado/ }));
    await user.click(await screen.findByRole('option', { name: 'Interrumpida' }));
    await user.keyboard('{Escape}');
    await user.click(within(filters).getByRole('button', { name: 'Aplicar' }));
    await waitFor(() => expect(sessions.getAllByRole('link')).toHaveLength(1));
    await user.click(screen.getByRole('button', { name: 'Estado: Interrumpida' }));
    expect(sessions.getAllByRole('link')).toHaveLength(3);
  });

  it('has no filter while they all ended the same', async () => {
    await save(['completed', 'completed']);
    renderUi(<HabitSessionPlans habitId="h1" title="Leer" />);
    expect(within(await list()).getAllByRole('link')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Filtrar' })).not.toBeInTheDocument();
  });
});
