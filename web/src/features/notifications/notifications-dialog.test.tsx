import { screen, waitFor, within } from '@testing-library/react';
import { useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationsDialog } from '@/features/notifications/notifications-dialog';
import type { AppNotification } from '@/features/notifications/use-notifications';
import { example } from '@/mocks/examples';
import { mockSession } from '@/mocks/state';
import { db } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

setupMockServer();

const base = example<{ results: AppNotification[] }>('listNotifications').results[0]!;
const habit = example<{ results: { id: string; title: string }[] }>('listHabits').results[0]!;

const notice = (
  id: string,
  type: string,
  payload: Record<string, unknown>,
  created_at: string,
): AppNotification => ({
  ...base,
  id,
  type: type as AppNotification['type'],
  payload: payload as AppNotification['payload'],
  read_at: null,
  created_at,
});

function Address() {
  return <output data-testid="address">{useLocation().pathname}</output>;
}

function show(onClose = () => undefined) {
  return renderUi(
    <>
      <NotificationsDialog onClose={onClose} />
      <Address />
    </>,
    { route: '/goals' },
  );
}

const list = () => screen.findByRole('dialog', { name: 'Notificaciones' });
/** The notices on the page, without the items of the pagination. */
const rows = async () =>
  (await within(await list()).findAllByRole('listitem')).filter((item) => item.dataset.type);

beforeEach(async () => {
  mockSession.signedIn = true;
  await db.habits.put(habit as never);
  await db.notifications.bulkPut([
    notice(
      'n-lost',
      'streak_lost',
      { habit_id: habit.id, period_start: '2026-12-20', length: 5, length_unit: 'days' },
      '2026-12-21T10:00:00Z',
    ),
    notice(
      'n-milestone',
      'milestone',
      { habit_id: habit.id, threshold: 7, threshold_unit: 'days' },
      '2026-12-20T10:00:00Z',
    ),
    notice('n-gone', 'calendar_link_broken', { habit_id: 'deleted-habit' }, '2026-12-19T10:00:00Z'),
  ]);
});

afterEach(async () => {
  await Promise.all([db.habits.clear(), db.notifications.clear(), db.ui_state.clear()]);
});

describe('Notifications dialog (flow 18, decision 9)', { timeout: 20_000 }, () => {
  it('says what a notice is about, reads it and leads to its habit', async () => {
    const { user } = show();
    expect(await screen.findByText('3 sin leer.')).toBeInTheDocument();
    await user.click(
      within(await list()).getByRole('button', { name: /Perdiste tu racha de 5 días/ }),
    );
    const detail = await screen.findByRole('dialog', { name: 'Perdiste tu racha de 5 días' });
    expect(detail).toHaveAccessibleDescription(
      new RegExp(`Llevabas 5 días con ${habit.title} y el último periodo cerró`),
    );
    expect(within(detail).getByText('Rachas perdidas')).toBeInTheDocument();
    await waitFor(async () =>
      expect((await db.notifications.get('n-lost'))?.read_at).not.toBeNull(),
    );
    await user.click(within(detail).getByRole('button', { name: 'Ver el hábito' }));
    expect(screen.getByTestId('address')).toHaveTextContent(`/habits/${habit.id}`);
  });

  it('closes the detail back to the list, which stays open', async () => {
    const onClose = vi.fn();
    const { user } = show(onClose);
    await user.click(within(await list()).getByRole('button', { name: /Nuevo hito: 7 días/ }));
    const detail = await screen.findByRole('dialog', { name: 'Nuevo hito: 7 días' });
    await user.click(within(detail).getByRole('button', { name: 'Cerrar' }));
    expect(await list()).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('has no button to a habit that was deleted', async () => {
    const { user } = show();
    await user.click(
      within(await list()).getByRole('button', { name: /Un bloque vinculado ya no existe/ }),
    );
    const detail = await screen.findByRole('dialog', { name: 'Un bloque vinculado ya no existe' });
    expect(detail).toHaveAccessibleDescription('El hábito de este aviso ya no existe.');
    expect(within(detail).getAllByRole('button')).toHaveLength(1);
  });

  it('filters by kind and goes back to the first page', async () => {
    await db.notifications.bulkPut(
      Array.from({ length: 10 }, (_, index) =>
        notice(
          `n-report-${String(index)}`,
          'report_ready',
          { horizon: 'week', period_start: '2026-11-09' },
          `2026-11-${String(10 + index)}T10:00:00Z`,
        ),
      ),
    );
    const { user } = show();
    expect(await rows()).toHaveLength(6);
    await user.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(screen.getByRole('status')).toHaveTextContent('Página 2 de 3');
    expect(await rows()).toHaveLength(6);

    await user.click(screen.getByRole('button', { name: 'Filtrar: Tipo de aviso' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Hitos de racha' }));
    expect(await rows()).toHaveLength(1);
    expect(screen.queryByRole('navigation', { name: 'Páginas de notificaciones' })).toBeNull();
    const chosen = screen.getByRole('button', { name: 'Tipo de aviso: Hitos de racha' });
    await waitFor(() => expect(chosen).toHaveFocus());

    await user.click(chosen);
    await user.click(await screen.findByRole('menuitem', { name: 'Metas' }));
    expect(await screen.findByText('No tienes avisos de este tipo.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tipo de aviso: Metas' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Todos' }));
    expect(await rows()).toHaveLength(6);
    expect(screen.getByRole('status')).toHaveTextContent('Página 1 de 3');
  });

  it('closes only the menu of the filter with Escape', async () => {
    const onClose = vi.fn();
    const { user } = show(onClose);
    await list();
    const filter = await screen.findByRole('button', { name: 'Filtrar: Tipo de aviso' });
    await user.click(filter);
    expect(await screen.findByRole('menu', { name: 'Tipo de aviso' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    expect(onClose).not.toHaveBeenCalled();
    await waitFor(() => expect(filter).toHaveFocus());
  });

  it('keeps a limit proposal unread until it is answered', async () => {
    await db.notifications.put(
      notice(
        'n-limit',
        'limit_proposal',
        { habit_id: habit.id, period_start: '2026-12-14', current_limit: 5, proposed_limit: 3 },
        '2026-12-22T10:00:00Z',
      ),
    );
    const { user } = show();
    await user.click(within(await list()).getByRole('button', { name: /Podrías bajar tu máximo/ }));
    const detail = await screen.findByRole('dialog', { name: 'Podrías bajar tu máximo' });
    expect((await db.notifications.get('n-limit'))?.read_at).toBeNull();
    await user.click(within(detail).getByRole('button', { name: 'Ahora no' }));
    await waitFor(async () =>
      expect((await db.notifications.get('n-limit'))?.read_at).not.toBeNull(),
    );
    expect(screen.queryByRole('dialog', { name: 'Podrías bajar tu máximo' })).toBeNull();
  });

  it('marks every notice read', async () => {
    const { user } = show();
    await user.click(await screen.findByRole('button', { name: 'Marcar todo como leído' }));
    expect(await screen.findByText('Estás al día.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Marcar todo como leído' })).toBeNull();
    expect((await db.notifications.get('n-milestone'))?.read_at).not.toBeNull();
  });

  it('leaves out a type of notice this build does not know', async () => {
    await db.notifications.put(notice('n-newer', 'from_a_newer_api', {}, '2026-12-23T10:00:00Z'));
    show();
    expect(await rows()).toHaveLength(3);
  });
});
