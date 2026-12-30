import { dismissToast, Toaster } from '@mikairo/ui';
import { act, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ShopPage } from '@/features/gamification/shop-page';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import type { ErrorCode } from '@/shared/api/problem';
import { db, wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

type S = components['schemas'];
type GoalRow = Parameters<typeof db.goals.put>[0];

const server = setupMockServer();

let wallet: S['Wallet'];

function tx(index: number, patch: Partial<S['CoinTransaction']> = {}): S['CoinTransaction'] {
  return {
    id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    amount: 6,
    reason: 'habit_target',
    habit: null,
    period_start: null,
    goal: null,
    streak_freeze: null,
    horizon: null,
    balance_after: 100,
    created_at: '2026-12-20T15:00:00Z',
    ...patch,
  };
}

beforeEach(async () => {
  mockSession.signedIn = true;
  dismissToast();
  await wipeLocalData();
  wallet = { ...example<S['Wallet']>('getWallet'), balance: 300, available_freezes: 1 };
  server.use(
    http.get('/wallet', () => HttpResponse.json(wallet)),
    http.get('/goals/locks', () => HttpResponse.json([])),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  // The offline test leaves the app's connectivity store offline until an `online` event.
  window.dispatchEvent(new Event('online'));
});

function renderShop(route = '/shop') {
  return renderUi(
    <>
      <ShopPage />
      <Toaster label="Notificaciones" />
    </>,
    { route },
  );
}

const READ = '3f2e1d0c-9b8a-4765-8432-10fedcba9876';
const RUN = '8d7c6b5a-4938-4271-8069-5f4e3d2c1b0a';

/** Today as the server lists it: Leer can be protected and Correr is not due. */
function serveDay(habits?: S['StreakFreezeOption'][]) {
  server.use(
    http.get('/store/streak-freezes/today', () =>
      HttpResponse.json({
        date: '2026-12-30',
        closes_at: '2026-12-31T05:00:00Z',
        habits: habits ?? [
          { habit: RUN, title: 'Correr', can_protect: false, reason: 'freeze_day_not_due' },
          { habit: READ, title: 'Leer', can_protect: true, reason: null },
        ],
      }),
    ),
  );
}

/** The history of the server: `rows` in pages of ten, and the queries it was asked. */
function serveHistory(rows: S['CoinTransaction'][]) {
  const asked: string[] = [];
  server.use(
    http.get('/wallet/transactions', ({ request }) => {
      const query = new URL(request.url).searchParams;
      const page = Number(query.get('page'));
      asked.push(`${query.get('kind') ?? 'all'}:${page}`);
      return HttpResponse.json({
        count: rows.length,
        next: null,
        previous: null,
        results: rows.slice((page - 1) * 10, page * 10),
      });
    }),
  );
  return asked;
}

describe('the Shop (flow 19)', () => {
  it('shows the loader until the wallet arrives', async () => {
    server.use(http.get('/wallet', () => new Promise<never>(() => undefined)));
    renderShop();
    expect(await screen.findByText('Cargando')).toBeInTheDocument();
  });

  it('explains how to earn: habits by frequency, goals by length and the rules', async () => {
    const { user } = renderShop();
    expect(await screen.findByRole('img', { name: '300 monedas' })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Cómo ganar' }));
    const table = screen.getByRole('table', { name: 'Monedas por frecuencia y resultado' });
    const quarterly = within(table).getByRole('row', { name: /Trimestral/ });
    expect(within(quarterly).getByRole('img', { name: '216 monedas ganadas' })).toBeInTheDocument();
    const goals = screen.getByRole('region', { name: 'Con tus metas' });
    expect(within(goals).getByRole('img', { name: '300 monedas ganadas' })).toBeInTheDocument();
    expect(
      within(goals).getByText('Si falla, descuenta 600. Cada submeta suma 90 o descuenta 180.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Tu saldo nunca baja de 0')).toBeInTheDocument();
  });

  it('pages the history and names what moved the coins', async () => {
    await db.goals.put({ id: 'g1', title: 'Leer 12 libros' } as GoalRow);
    const rows = Array.from({ length: 12 }, (_, index) => tx(index + 1));
    rows[0] = tx(1, { reason: 'goal_approved', goal: 'g1', amount: 100 });
    rows[1] = tx(2, { reason: 'goal_lock_repurchase', amount: -150 });
    rows[11] = tx(12, { reason: 'horizon_bonus', amount: 100 });
    const asked = serveHistory(rows);
    const { user } = renderShop('/shop?tab=history');
    expect(await screen.findByText('Leer 12 libros')).toBeInTheDocument();
    expect(screen.getByText('Metas desbloqueadas')).toBeInTheDocument();
    expect(screen.queryByText(/Bono de horizonte/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(await screen.findByText(/Bono de horizonte/)).toBeInTheDocument();
    expect(asked).toEqual(['all:1', 'all:2']);
  });

  it('opens the detail of a movement: why, the period and the balance before and after', async () => {
    await db.habits.put({ id: READ, title: 'Leer' } as S['Habit']);
    serveHistory([
      tx(1, { reason: 'habit_failed', habit: READ, amount: -4, period_start: '2026-12-19' }),
    ]);
    const { user } = renderShop('/shop?tab=history');
    await user.click(await screen.findByRole('button', { name: /Leer/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Leer' });
    expect(dialog).toHaveTextContent('El periodo cerró sin llegar al mínimo.');
    expect(dialog).toHaveTextContent(/sábado, 19 dic/);
    expect(dialog).toHaveTextContent(/Saldo antes104/);
    expect(dialog).toHaveTextContent(/Saldo después100/);
    expect(within(dialog).getByRole('button', { name: 'Ver el hábito' })).toBeInTheDocument();
  });

  it('filters the history by kind from the first page', async () => {
    const asked = serveHistory(Array.from({ length: 12 }, (_, index) => tx(index + 1)));
    const { user } = renderShop('/shop?tab=history');
    await user.click(await screen.findByRole('button', { name: 'Página siguiente' }));
    await user.click(screen.getByRole('combobox', { name: 'Mostrar' }));
    await user.click(await screen.findByRole('option', { name: 'Compras' }));
    await waitFor(() => expect(asked.at(-1)).toBe('purchases:1'));
  });

  it('says when there is no activity', async () => {
    serveHistory([]);
    renderShop('/shop?tab=history');
    expect(await screen.findByText('Todavía no hay movimientos.')).toBeInTheDocument();
  });

  it('protects only what applies today and says why the rest does not', async () => {
    serveDay();
    renderShop();
    const run = (await screen.findByText('Correr')).closest('li') as HTMLElement;
    expect(run).toHaveTextContent('No aplica: hoy no toca');
    const blocked = within(run).getByRole('button', { name: 'Proteger' });
    expect(blocked).toHaveAttribute('aria-disabled', 'true');
    expect(blocked).toHaveAccessibleDescription(
      'Este hábito no toca hoy. Solo puedes protegerlo en los días que elegiste para hacerlo.',
    );
    const read = screen.getByText('Leer').closest('li') as HTMLElement;
    expect(within(read).getByRole('button', { name: 'Proteger' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
    // What can be protected goes first.
    expect(read.compareDocumentPosition(run)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('reads the cached wallet offline and says why each purchase waits', async () => {
    server.use(http.get('/goals/locks', () => HttpResponse.json(example('listGoalLocks'))));
    serveDay([{ habit: READ, title: 'Leer', can_protect: true, reason: null }]);
    renderShop();
    expect(await screen.findByText('Leer')).toBeInTheDocument();
    expect(await screen.findByText('Metas mensuales')).toBeInTheDocument();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(await screen.findByText(/Comprar, proteger un día y recomprar/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '300 monedas' })).toBeInTheDocument();
    for (const name of ['Comprar', 'Proteger', 'Recomprar Metas mensuales']) {
      const button = screen.getByRole('button', { name });
      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(button).toHaveAccessibleDescription('Necesita conexión a internet.');
    }
  });

  const freezeErrors: [ErrorCode, string][] = [
    ['freeze_habit_not_eligible', 'Los protectores solo cubren hábitos diarios.'],
    ['freeze_week_used', 'Ya protegiste un día de este hábito esta semana.'],
    ['freeze_consecutive_day', 'No se pueden proteger dos seguidos.'],
    ['freeze_not_today', 'Solo puedes proteger el día de hoy'],
    ['freeze_day_taken', 'Ya protegiste otro hábito hoy.'],
  ];

  it.each(freezeErrors)('says exactly why a day cannot be protected: %s', async (code, text) => {
    server.use(
      http.post('/habits/{id}/streak-freeze', () =>
        HttpResponse.json(problem(422, code, 'Refused'), { status: 422 }),
      ),
    );
    serveDay([{ habit: READ, title: 'Leer', can_protect: true, reason: null }]);
    const { user } = renderShop();
    await user.click(await screen.findByRole('button', { name: 'Proteger' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Proteger' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No pudimos proteger el día');
    expect(alert).toHaveTextContent(text);
    expect(within(alert).queryByRole('button', { name: 'Intentar de nuevo' })).toBeNull();
  });

  it('repurchases a locked horizon and confirms with a toast', async () => {
    let locks = example<S['GoalLock'][]>('listGoalLocks');
    let paid = false;
    server.use(
      http.get('/goals/locks', () => HttpResponse.json(locks)),
      http.post('/store/goal-locks/{horizon}/repurchase', ({ params }) => {
        paid = params.horizon === 'monthly';
        locks = [];
        wallet = { ...wallet, balance: 150 };
        return HttpResponse.json(wallet);
      }),
    );
    const { user } = renderShop();
    const row = (await screen.findByText('Metas mensuales')).closest('li');
    expect(row).not.toBeNull();
    expect(
      within(row as HTMLElement).getByRole('img', { name: 'Cuesta 150 monedas' }),
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Recomprar Metas mensuales' }));
    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'Notificaciones' })).toHaveTextContent(
        'Metas mensuales desbloqueadas.',
      ),
    );
    expect(paid).toBe(true);
    expect(await screen.findByRole('img', { name: '150 monedas' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Metas mensuales')).not.toBeInTheDocument());
  });

  it('keeps Repurchase with its reason when the balance is short', async () => {
    wallet = { ...wallet, balance: 40 };
    server.use(http.get('/goals/locks', () => HttpResponse.json(example('listGoalLocks'))));
    renderShop();
    const button = await screen.findByRole('button', { name: 'Recomprar Metas mensuales' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAccessibleDescription('No te alcanzan las monedas: tienes 40 de 150.');
  });
});

describe('freeze purchase failures', () => {
  it('points to the ways to earn coins when the balance is short', async () => {
    server.use(
      http.post('/store/streak-freezes/purchase', () =>
        HttpResponse.json(problem(422, 'insufficient_coins', 'Insufficient coins'), {
          status: 422,
        }),
      ),
    );
    const { user } = renderShop();
    await user.click(await screen.findByRole('button', { name: 'Comprar' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No pudimos comprar el protector');
    expect(within(alert).queryByRole('button', { name: 'Intentar de nuevo' })).toBeNull();
    await user.click(within(alert).getByRole('button', { name: 'Cómo ganar monedas' }));
    expect(screen.getByRole('tab', { name: 'Cómo ganar' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('buys again from the banner after a server error, then confirms with a toast', async () => {
    server.use(
      http.post(
        '/store/streak-freezes/purchase',
        () => HttpResponse.json(problem(500, 'server_error', 'Server error'), { status: 500 }),
        { once: true },
      ),
    );
    const { user } = renderShop();
    await user.click(await screen.findByRole('button', { name: 'Comprar' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No pudimos comprar el protector');
    await user.click(within(alert).getByRole('button', { name: 'Intentar de nuevo' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'Notificaciones' })).toHaveTextContent(
        'Protector comprado',
      ),
    );
  });
});
