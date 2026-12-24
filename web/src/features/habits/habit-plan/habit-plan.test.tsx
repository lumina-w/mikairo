import { screen } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Backlog } from '@/features/habits/habit-plan/backlog-order';
import { HabitPlan } from '@/features/habits/habit-plan/habit-plan';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();
const backlog = example<Backlog>('getHabitBacklog');

beforeEach(() => {
  mockSession.signedIn = true;
  server.use(http.get('/habits/{id}/backlog', () => HttpResponse.json(backlog)));
});

describe('HabitPlan (flow 15)', () => {
  it('lists the pending items of each stage with their actions', async () => {
    renderUi(<HabitPlan habitId={backlog.habit} online block={null} />);
    expect(await screen.findByRole('list', { name: 'Elementos de Draft' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Write chapter one' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Nuevo elemento' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Acciones de Write chapter one' }),
    ).toBeInTheDocument();
  });

  it('keeps an archived habit read only, with no add field and no menus', async () => {
    renderUi(
      <HabitPlan
        habitId={backlog.habit}
        online
        block={{ kind: 'archived', reason: 'El hábito está archivado' }}
      />,
    );
    expect(await screen.findByRole('checkbox', { name: 'Write chapter one' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Nuevo elemento' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Acciones de Write chapter one' })).toBeNull();
  });
});
