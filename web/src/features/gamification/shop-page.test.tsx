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
    expect(within(goals).getByRole('img', { name: '600 monedas descontadas' })).toBeInTheDocument();
    expect(within(goals).getByText('Objetivo principal del trimestre')).toBeInTheDocument();
    expect(within(goals).getByText('Cada submeta suma 90 o descuenta 180.')).toBeInTheDocument();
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
    expect(screen.getByText('Metas u objetivos desbloqueados')).toBeInTheDocument();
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

  it('words a closed goal and a closed main objective the same way', async () => {
    await db.goals.put({ id: 'g1', title: 'Leer 12 libros' } as GoalRow);
    serveHistory([
      tx(1, { reason: 'goal_approved', goal: 'g1', amount: 300 }),
      tx(2, { reason: 'goal_failed', amount: -200 }),
    ]);
    const { user } = renderShop('/shop?tab=history');
    const gone = (await screen.findByText('Una meta u objetivo eliminado')).closest('li');
    expect(gone).toHaveTextContent('Cierre no cumplido');
    await user.click(await screen.findByRole('button', { name: /Leer 12 libros/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Leer 12 libros' });
    expect(dialog).toHaveTextContent('Cierre aprobado');
    expect(dialog).toHaveTextContent('Cerró con todas sus métricas en el mínimo o más');
    expect(within(dialog).getByRole('button', { name: 'Ver su página' })).toBeInTheDocument();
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
    const { user } = renderShop();
    const read = (await screen.findByText('Leer')).closest('li') as HTMLElement;
    expect(within(read).getByRole('button', { name: 'Proteger' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
    // The rest is folded, each habit with its reason and no button.
    const fold = screen.getByRole('button', { name: /Hábitos que no puedes proteger hoy/ });
    expect(fold).toHaveAttribute('aria-expanded', 'false');
    await user.click(fold);
    const run = screen.getByText('Correr').closest('li') as HTMLElement;
    expect(run).toHaveTextContent('Este hábito no toca hoy.');
    expect(within(run).queryByRole('button')).toBeNull();
  });

  it('reads the cached wallet offline and says why each purchase waits', async () => {
    server.use(http.get('/goals/locks', () => HttpResponse.json(example('listGoalLocks'))));
    serveDay([{ habit: READ, title: 'Leer', can_protect: true, reason: null }]);
    renderShop();
    expect(await screen.findByText('Leer')).toBeInTheDocument();
    expect(await screen.findByText('Metas mensuales bloqueadas')).toBeInTheDocument();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(
      await screen.findByText(/Comprar, proteger un día y desbloquear metas u objetivos/),
    ).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '300 monedas' })).toBeInTheDocument();
    for (const name of ['Comprar', 'Proteger', 'Desbloquear metas mensuales']) {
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

  it('unlocks goals once confirmed and confirms with a toast', async () => {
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
    const row = (await screen.findByText('Metas mensuales bloqueadas')).closest('li');
    expect(row).not.toBeNull();
    expect(
      within(row as HTMLElement).getByRole('img', { name: 'Cuesta 150 monedas' }),
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Desbloquear metas mensuales' }));
    const dialog = await screen.findByRole('alertdialog', {
      name: '¿Desbloquear tus metas mensuales?',
    });
    expect(dialog).toHaveTextContent('Pagas 150 monedas. Tu saldo pasa de 300 a 150.');
    expect(paid).toBe(false);
    await user.click(within(dialog).getByRole('button', { name: 'Desbloquear' }));
    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'Notificaciones' })).toHaveTextContent(
        'Metas mensuales desbloqueadas.',
      ),
    );
    expect(paid).toBe(true);
    expect(await screen.findByRole('img', { name: '150 monedas' })).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByText('Metas mensuales bloqueadas')).not.toBeInTheDocument(),
    );
  });

  it('names the main objectives in every text of their lock', async () => {
    let locks = example<S['GoalLock'][]>('listGoalLocks').map((lock) => ({
      ...lock,
      horizon: 'quarterly' as const,
    }));
    server.use(
      http.get('/goals/locks', () => HttpResponse.json(locks)),
      http.post('/store/goal-locks/{horizon}/repurchase', () => {
        locks = [];
        return HttpResponse.json(wallet);
      }),
    );
    const { user } = renderShop();
    const list = await screen.findByRole('region', { name: 'Metas y objetivos bloqueados' });
    expect(within(list).getByText('Objetivos principales bloqueados')).toBeInTheDocument();
    await user.click(
      within(list).getByRole('button', { name: 'Desbloquear objetivos principales' }),
    );
    const dialog = await screen.findByRole('alertdialog', {
      name: '¿Desbloquear tus objetivos principales?',
    });
    await user.click(within(dialog).getByRole('button', { name: 'Desbloquear' }));
    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'Notificaciones' })).toHaveTextContent(
        'Objetivos principales desbloqueados.',
      ),
    );
  });

  it('keeps Unlock with its reason when the balance is short', async () => {
    wallet = { ...wallet, balance: 40 };
    server.use(http.get('/goals/locks', () => HttpResponse.json(example('listGoalLocks'))));
    renderShop();
    const button = await screen.findByRole('button', { name: 'Desbloquear metas mensuales' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAccessibleDescription('No te alcanzan las monedas: tienes 40 de 150.');
  });
});

describe('the review of the Shop (flow 19, decision 10)', () => {
  it.each([
    [{ balance: 60 }, 'Te faltan 40 monedas para el próximo protector.'],
    [{ balance: 300 }, 'Te alcanza para un protector.'],
    [{ balance: 60, available_freezes: 3 }, 'Ya tienes el máximo de protectores.'],
  ])('says how far the next freeze is: %o', async (patch, text) => {
    wallet = { ...wallet, ...patch };
    renderShop();
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it('says when the locked goals could not be read, and reads them again', async () => {
    let fail = true;
    server.use(
      http.get('/goals/locks', () =>
        fail
          ? HttpResponse.json(problem(500, 'server_error', 'Server error'), { status: 500 })
          : HttpResponse.json(example('listGoalLocks')),
      ),
    );
    const { user } = renderShop();
    const title = await screen.findByText(
      'No pudimos revisar si tienes metas u objetivos bloqueados',
    );
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Intentar de nuevo' }));
    expect(await screen.findByText('Metas mensuales bloqueadas')).toBeInTheDocument();
    expect(title).not.toBeInTheDocument();
  });

  it('charges nothing when the purchase is cancelled', async () => {
    let bought = false;
    server.use(
      http.post('/store/streak-freezes/purchase', () => {
        bought = true;
        return HttpResponse.json(problem(500, 'server_error', 'Server error'), { status: 500 });
      }),
    );
    const { user } = renderShop();
    await user.click(await screen.findByRole('button', { name: 'Comprar' }));
    const dialog = await screen.findByRole('alertdialog', { name: '¿Comprar un protector?' });
    expect(dialog).toHaveTextContent('Pagas 100 monedas. Tu saldo pasa de 300 a 200.');
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(bought).toBe(false);
  });

  it('lists the freezes bought, earned and used, with no coins, and opens one', async () => {
    await db.habits.put({ id: READ, title: 'Leer' } as S['Habit']);
    serveHistory([]);
    const at = '2026-12-20T15:00:00Z';
    server.use(
      http.get('/store/streak-freezes/events', () =>
        HttpResponse.json({
          count: 3,
          next: null,
          previous: null,
          results: [
            { freeze: RUN, event: 'used', occurred_at: at, habit: READ, date: '2026-12-19' },
            { freeze: READ, event: 'bonus', occurred_at: at, habit: null, date: null },
            { freeze: RUN, event: 'purchase', occurred_at: at, habit: null, date: null },
          ],
        }),
      ),
    );
    const { user } = renderShop('/shop?tab=history');
    await user.click(await screen.findByRole('combobox', { name: 'Mostrar' }));
    await user.click(await screen.findByRole('option', { name: 'Protectores' }));
    const list = await screen.findByRole('region', { name: 'Protectores' });
    const rows = await within(list).findAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent(/Leer.*Día protegido: sábado, 19 dic.*Usado/);
    expect(rows[1]).toHaveTextContent('Ganado');
    expect(rows[2]).toHaveTextContent('Comprado');
    expect(within(list).queryByRole('img', { name: /monedas/ })).toBeNull();
    await user.click(within(list).getByRole('button', { name: /Leer/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Leer' });
    expect(dialog).toHaveTextContent('Usaste un protector en este hábito.');
    expect(within(dialog).getByRole('button', { name: 'Ver el hábito' })).toBeInTheDocument();
  });
});

type User = ReturnType<typeof renderShop>['user'];

async function confirmPurchase(user: User) {
  const dialog = await screen.findByRole('alertdialog', { name: '¿Comprar un protector?' });
  await user.click(within(dialog).getByRole('button', { name: 'Comprar' }));
}

async function buyFreeze(user: User) {
  await user.click(await screen.findByRole('button', { name: 'Comprar' }));
  await confirmPurchase(user);
}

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
    await buyFreeze(user);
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
    await buyFreeze(user);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No pudimos comprar el protector');
    await user.click(within(alert).getByRole('button', { name: 'Intentar de nuevo' }));
    await confirmPurchase(user);
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'Notificaciones' })).toHaveTextContent(
        'Protector comprado',
      ),
    );
  });
});
