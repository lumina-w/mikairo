import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mockDb } from '@/mocks/handlers/habits';
import { mockSession } from '@/mocks/state';
import { db, wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';
import { ArchivePage } from '@/features/archive/archive-page';

setupMockServer();

const READING = '7c6b5a49-3827-4165-a4b3-c2d1e0f9a8b7';
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function reading() {
  const habit = mockDb.habits.find((h) => h.id === READING);
  if (!habit) throw new Error('The mocks have no archived habit');
  return habit;
}

beforeEach(async () => {
  await wipeLocalData();
  mockSession.signedIn = true;
});

afterEach(() => {
  reading().keep_logging = true;
});

describe('Archive logging (R8, owner decision of 10-11-2026)', () => {
  it('logs an archived habit with keep logging on through the outbox', async () => {
    const { user } = renderUi(<ArchivePage />, { route: '/archive' });
    const card = await screen.findByRole('article', { name: 'Reading' });
    expect(screen.getByRole('switch', { name: 'Seguir registrando: Reading' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(within(card).getByText('Pendiente')).toBeInTheDocument();

    await user.click(within(card).getByRole('button', { name: 'Sumar 1 veces' }));

    await waitFor(() => expect(within(card).getByRole('status')).toHaveTextContent('1'));
    expect(within(card).getAllByText('Mínimo cumplido').length).toBeGreaterThan(0);
    expect(within(card).getByText('Sin sincronizar')).toBeInTheDocument();
    const [entry] = await db.outbox.toArray();
    expect(entry).toMatchObject({ entity: 'habit_log', op: 'upsert', status: 'pending' });
    expect(entry?.id).toMatch(UUID_V4);
    expect(entry?.updated_at).toEqual(expect.any(String));
    expect(entry?.data).toMatchObject({ habit: READING, value: 1, source: 'quick' });
    const [row] = await db.habit_logs.toArray();
    expect(row?.id).toBe(entry?.id);

    await user.click(within(card).getByRole('button', { name: 'Restar 1 veces' }));
    await waitFor(async () => expect(await db.outbox.count()).toBe(0));
    expect(await db.habit_logs.count()).toBe(0);
  });

  it('shows no logging control while keep logging is off', async () => {
    reading().keep_logging = false;
    const { user } = renderUi(<ArchivePage />, { route: '/archive' });
    const keepLogging = await screen.findByRole('switch', { name: 'Seguir registrando: Reading' });
    expect(keepLogging).toHaveAttribute('aria-checked', 'false');
    expect(screen.queryByRole('article', { name: 'Reading' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sumar/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Reading/ })).toHaveAttribute(
      'href',
      `/habits/${READING}`,
    );

    await user.click(keepLogging);
    expect(await screen.findByRole('article', { name: 'Reading' })).toBeInTheDocument();
    expect(keepLogging).toHaveAttribute('aria-checked', 'true');
    expect(await db.outbox.count()).toBe(0);
  });
});
