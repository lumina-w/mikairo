import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HabitSummaryDialog } from '@/features/habits/habit-summary/habit-summary-dialog';
import type { Habit } from '@/features/habits/use-habits';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { formDialogOf } from '@/shared/hooks/use-form-dialog';
import { wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();
const base = example<Habit>('getHabit');

const serve = (patch: Partial<Habit> = {}) => {
  const habit: Habit = { ...base, title: 'Leer', status: 'active', link_type: 'free', ...patch };
  server.use(http.get('/habits/{id}', () => HttpResponse.json(habit)));
};

function Form() {
  return <output>{formDialogOf(useLocation().state)?.form}</output>;
}
const open = ({ editable = false, title }: { editable?: boolean; title?: string } = {}) => {
  const onClose = vi.fn();
  const onReactivate = vi.fn();
  const view = renderUi(
    <>
      <Form />
      <Routes>
        <Route
          path="/goals"
          element={
            <HabitSummaryDialog
              habitId={base.id}
              onClose={onClose}
              {...(title ? { title } : {})}
              {...(editable ? { editable: true as const, onReactivate } : {})}
            />
          }
        />
        <Route path="*" element={<p>Otra página</p>} />
      </Routes>
    </>,
    { route: '/goals' },
  );
  return { ...view, onClose, onReactivate };
};

beforeEach(() => {
  mockSession.signedIn = true;
});
afterEach(async () => {
  await wipeLocalData();
});

describe('the summary of a habit out of Today (flow 07)', () => {
  it('opens by id on its progress, with the link to the full detail and no action', async () => {
    serve();
    open();
    const dialog = await screen.findByRole('dialog', { name: 'Leer' });
    expect(within(dialog).getByRole('tab', { name: 'Progreso' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(within(dialog).getByRole('link', { name: 'Ver detalle completo' })).toHaveAttribute(
      'href',
      `/habits/${base.id}`,
    );
    expect(within(dialog).queryByRole('tab', { name: 'Hoy' })).toBeNull();
    expect(within(dialog).queryByRole('tab', { name: 'Plan' })).toBeNull();
    expect(within(dialog).queryByRole('button', { name: 'Editar' })).toBeNull();
  });

  it('lists its last periods, the ones of its page', async () => {
    serve();
    const { user } = open();
    await user.click(await screen.findByRole('tab', { name: 'Historial' }));
    const list = within(await screen.findByRole('region', { name: 'Historial' }));
    expect(list.getByRole('listitem')).toHaveTextContent(/8 de noviembre de 2026/);
  });

  it('has the plan of a calendar habit', async () => {
    serve({ link_type: 'calendar' });
    open();
    expect(await screen.findByRole('tab', { name: 'Plan' })).toBeInTheDocument();
  });

  it('edits it where the page allows it, once the summary is closed', async () => {
    serve();
    const { user, onClose } = open({ editable: true });
    await user.click(await screen.findByRole('button', { name: 'Editar' }));
    expect(onClose).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(screen.getByRole('status', { hidden: true })).toHaveTextContent(
        `/habits/${base.id}/edit`,
      ),
    );
  });

  it('reactivates an archived habit in place of editing it, once the summary is closed', async () => {
    serve({ status: 'archived' });
    const { user, onClose, onReactivate } = open({ editable: true });
    await user.click(await screen.findByRole('button', { name: 'Reactivar' }));
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
    expect(onClose).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(onReactivate).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ id: base.id }),
      ),
    );
  });

  it('only reads an archived habit on the other pages', async () => {
    serve({ status: 'archived' });
    open();
    await screen.findByRole('tab', { name: 'Progreso' });
    expect(screen.queryByRole('button', { name: 'Reactivar' })).toBeNull();
  });

  it('keeps the title of the page and says when the habit could not be read', async () => {
    server.use(
      http.get('/habits/{id}', () =>
        HttpResponse.json(problem(500, 'server_error', 'Server error'), { status: 500 }),
      ),
    );
    open({ title: 'Leer' });
    const dialog = await screen.findByRole('dialog', { name: 'Leer' });
    expect(await within(dialog).findByText('No pudimos cargar esta parte')).toBeInTheDocument();
  });
});
