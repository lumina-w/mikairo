import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Habit } from '@/features/habits/use-habits';
import { ActiveSessionPage } from '@/features/sessions/active-session-page';
import { useSessionStore } from '@/features/sessions/session-store';
import { example } from '@/mocks/examples';
import { mockSession } from '@/mocks/state';
import { db, wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

setupMockServer();

const WRITE = 'habit-write';

async function running(goal: string | null) {
  const [base] = example<{ results: Habit[] }>('listHabits').results;
  await db.habits.put({ ...base!, id: WRITE, title: 'Escribir', link_type: 'calendar', goal });
  await useSessionStore.getState().start({
    habitId: WRITE,
    habitTitle: 'Escribir',
    config: { work_minutes: 25, break_minutes: 5, long_break_minutes: null, cycles: 4 },
    presetId: null,
    eventInstance: null,
  });
  renderUi(<ActiveSessionPage />, { route: '/sessions/active' });
}

beforeEach(async () => {
  await wipeLocalData();
  mockSession.signedIn = true;
  useSessionStore.setState({ active: null, restored: true });
});

describe('the running session page (flow 16)', () => {
  it("links to the plan of the habit's goal", async () => {
    await running('goal-book');
    expect(await screen.findByRole('link', { name: 'Ver plan completo' })).toHaveAttribute(
      'href',
      '/goals/goal-book?tab=plan',
    );
  });

  it('shows no plan link without a goal', async () => {
    await running(null);
    expect(await screen.findByRole('button', { name: 'Terminar sesión' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Ver plan completo' })).not.toBeInTheDocument();
  });
});
