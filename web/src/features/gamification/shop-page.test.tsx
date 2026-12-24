import { dismissToast, Toaster } from '@mikairo/ui';
import { act, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ShopPage } from '@/features/gamification/shop-page';
import { example } from '@/mocks/examples';
import { gamificationDb } from '@/mocks/handlers/gamification';
import { http, problem } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import type { ErrorCode } from '@/shared/api/problem';
import { db, wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

type S = components['schemas'];

const server = setupMockServer();
const HOUR = 60 * 60 * 1000;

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

function renderShop() {
  return renderUi(
    <>
      <ShopPage />
      <Toaster label="Notificaciones" />
    </>,
    { route: '/shop' },
  );
}

/** A failed day of a daily habit inside its 48 h window, synced to the local database. */
async function seedProtectableDay() {
  const period = structuredClone(gamificationDb.periods[0] as S['PeriodResult']);
  period.freeze_deadline = new Date(Date.now() + 20 * HOUR).toISOString();
  await db.period_results.put(period);
  await db.habits.put({ id: period.habit, title: 'Leer' } as S['Habit']);
  return period;
}

describe('the Shop (flow 19)', () => {
  it('shows the loader until the wallet arrives', async () => {
    server.use(http.get('/wallet', () => new Promise<never>(() => undefined)));
    renderShop();
    expect(await screen.findByText('Cargando')).toBeInTheDocument();
  });

  it('shows the balance, the coin table by frequency and an empty activity', async () => {
    server.use(
      http.get('/wallet/transactions', () =>
        HttpResponse.json({ next: null, previous: null, results: [] }),
      ),
    );
    renderShop();
    expect(await screen.findByRole('img', { name: '300 monedas' })).toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'Monedas por frecuencia y resultado' });
    const quarterly = within(table).getByRole('row', { name: /Trimestral/ });
    expect(within(quarterly).getByRole('img', { name: '216 monedas ganadas' })).toBeInTheDocument();
    expect(
      within(quarterly).getByRole('img', { name: '144 monedas descontadas' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Todavía no hay movimientos.')).toBeInTheDocument();
  });

  it('names every reason of the activity and loads the next cursor page', async () => {
    const first = [
      tx(1, { reason: 'freeze_purchase', amount: -100 }),
      tx(2, { reason: 'goal_lock_repurchase', amount: -150 }),
    ];
    const second = [tx(3, { reason: 'horizon_bonus', amount: 100 })];
    server.use(
      http.get('/wallet/transactions', ({ request }) => {
        const cursor = new URL(request.url).searchParams.get('cursor');
        return HttpResponse.json(
          cursor === 'page2'
            ? { next: null, previous: null, results: second }
            : {
                next: 'https://app.mikairo.co/api/v1/wallet/transactions?cursor=page2',
                previous: null,
                results: first,
              },
        );
      }),
    );
    const { user } = renderShop();
    expect(await screen.findByText('Protector de racha')).toBeInTheDocument();
    expect(screen.getByText('Hábitos desbloqueados')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '150 monedas descontadas' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ver más movimientos' }));
    expect(await screen.findByText('Bono de horizonte de un hábito')).toBeInTheDocument();
  });

  it('reads the cached wallet offline and says why each purchase waits', async () => {
    server.use(http.get('/goals/locks', () => HttpResponse.json(example('listGoalLocks'))));
    await seedProtectableDay();
    renderShop();
    expect(await screen.findByRole('img', { name: '300 monedas' })).toBeInTheDocument();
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
    [
      'freeze_habit_not_eligible',
      'Los protectores solo cubren hábitos diarios que tocan todos los días.',
    ],
    ['freeze_week_used', 'Ya usaste un protector en este hábito esta semana.'],
    ['freeze_consecutive_day', 'Un protector no puede cubrir dos días seguidos.'],
    ['freeze_day_taken', 'Otro hábito ya usó un protector ese día.'],
  ];

  it.each(freezeErrors)('says exactly why a day cannot be protected: %s', async (code, text) => {
    server.use(
      http.post('/habits/{id}/streak-freeze', () =>
        HttpResponse.json(problem(422, code, 'Refused'), { status: 422 }),
      ),
    );
    await seedProtectableDay();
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
    const earn = within(alert).getByRole('link', { name: 'Cómo ganar monedas' });
    const target = earn.getAttribute('href')?.slice(1) ?? '';
    expect(document.getElementById(target)).toHaveTextContent('Cómo ganar monedas');
    expect(within(alert).queryByRole('button', { name: 'Intentar de nuevo' })).toBeNull();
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
