import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NoticesSection } from '@/features/notifications/notices-section';
import type { AppNotification } from '@/features/notifications/use-notifications';
import { example } from '@/mocks/examples';
import { mockSession } from '@/mocks/state';
import { db } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

setupMockServer();

const base = example<{ results: AppNotification[] }>('listNotifications').results[0]!;
const habit = example<{ results: { id: string; title: string }[] }>('listHabits').results[0]!;

beforeEach(async () => {
  mockSession.signedIn = true;
  await db.habits.put(habit as never);
  await db.notifications.bulkPut([
    {
      ...base,
      id: 'n-milestone',
      type: 'milestone',
      payload: { habit_id: habit.id, threshold: 7, threshold_unit: 'days' } as never,
      read_at: null,
      created_at: '2026-12-20T10:00:00Z',
    },
    {
      ...base,
      id: 'n-gone',
      type: 'calendar_link_broken',
      payload: { habit_id: 'deleted-habit' } as never,
      read_at: null,
      created_at: '2026-12-19T10:00:00Z',
    },
  ]);
});

afterEach(async () => {
  await Promise.all([db.habits.clear(), db.notifications.clear(), db.ui_state.clear()]);
});

describe('notices (flow 18)', () => {
  it('reads the synced notices from the device, newest first, and marks them all read', async () => {
    const { user } = renderUi(<NoticesSection />, { route: '/notifications' });
    expect(
      await screen.findByRole('link', { name: /Nuevo hito: 7 días.*Sin leer/ }),
    ).toHaveAttribute('href', `/habits/${habit.id}`);
    // A notice whose habit was deleted shows without a link.
    expect(screen.getByText('Hábito eliminado')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Un bloque vinculado/ })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Marcar todo como leído' }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Marcar todo como leído' })).toBeNull(),
    );
    expect((await db.notifications.get('n-milestone'))?.read_at).not.toBeNull();
  });

  it('leaves out a kind of notice this build does not know', async () => {
    await db.notifications.put({
      ...base,
      id: 'n-newer',
      type: 'from_a_newer_api' as never,
      payload: {} as never,
      read_at: null,
      created_at: '2026-12-21T10:00:00Z',
    });
    renderUi(<NoticesSection />, { route: '/notifications' });
    expect(await screen.findByRole('link', { name: /Nuevo hito: 7 días/ })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });
});
