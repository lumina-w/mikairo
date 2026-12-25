import { HttpResponse } from 'msw';
import type { components } from '@/shared/api/schema.gen';
import { addDaysLocal, todayIn } from '@/shared/lib/dates';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';
import { mockSeenMilestones } from '@/mocks/state';
import { lastClosedWeek } from '@/mocks/handlers/reports';
import { mockDb } from '@/mocks/handlers/habits';

type S = components['schemas'];
type Cursor<T> = { next: string | null; previous: string | null; results: T[] };
type Page<T> = { count: number; next: null; previous: null; results: T[] };

const HOUR = 60 * 60 * 1000;
const iso = (ms = Date.now()) => new Date(ms).toISOString();

/** A failed, closed period of the second example habit, still inside its 48 h freeze window (R19). */
function seedPeriod(): S['PeriodResult'] {
  const base = example<Page<S['PeriodResult']>>('getHabitHistory').results[0];
  if (!base) throw new Error('No PeriodResult example');
  const habit = example<Page<S['Habit']>>('listHabits').results[1];
  const yesterday = addDaysLocal(todayIn('America/Bogota'), -1);
  return {
    ...base,
    id: crypto.randomUUID(),
    habit: habit?.id ?? base.habit,
    period_start: yesterday,
    period_end: yesterday,
    total_value: 0.5,
    met_minimum: false,
    met_target: false,
    protected_by_freeze: false,
    streak_after: 0,
    freeze_deadline: iso(Date.now() + 30 * HOUR),
  };
}

/** In-memory gamification state seeded from the contract examples. */
export const gamificationDb = {
  wallet: example<S['Wallet']>('getWallet'),
  transactions: example<Cursor<S['CoinTransaction']>>('listCoinTransactions').results,
  periods: [seedPeriod()],
  milestones: example<Page<S['Milestone']>>('listMilestones').results.map((m) => ({
    ...m,
    seen_at: mockSeenMilestones.has(m.id) ? m.achieved_at : m.seen_at,
  })),
  notifications: [
    {
      id: crypto.randomUUID(),
      type: 'report_ready',
      payload: { horizon: 'week', period_start: lastClosedWeek() } as never,
      read_at: null,
      created_at: iso(),
    },
    ...example<Cursor<S['Notification']>>('listNotifications').results,
  ] satisfies S['Notification'][],
};

const cursor = <T>(results: T[]): Cursor<T> => ({ next: null, previous: null, results });

export const gamificationHandlers = [
  http.get('/wallet', () => HttpResponse.json(gamificationDb.wallet)),
  http.get('/wallet/transactions', ({ request }) => {
    // The cursor is the offset into the newest-first list; opaque to the client, as the API's.
    const url = new URL(request.url);
    const limit = Number(url.searchParams.get('limit') ?? 50);
    const offset = Number(url.searchParams.get('cursor') ?? 0);
    const all = [...gamificationDb.transactions].reverse();
    const end = offset + limit;
    const next = new URL(url);
    next.searchParams.set('cursor', String(end));
    return HttpResponse.json({
      next: end < all.length ? next.toString() : null,
      previous: null,
      results: all.slice(offset, end),
    });
  }),
  http.post('/store/streak-freezes/purchase', () => {
    const wallet = gamificationDb.wallet;
    if (wallet.available_freezes >= wallet.streak_freeze_max_available) {
      return HttpResponse.json(problem(422, 'freeze_limit_reached', 'Freeze limit reached'), {
        status: 422,
      });
    }
    if (wallet.balance < wallet.streak_freeze_price) {
      return HttpResponse.json(problem(422, 'insufficient_coins', 'Not enough coins'), {
        status: 422,
      });
    }
    wallet.balance -= wallet.streak_freeze_price;
    wallet.available_freezes += 1;
    const freeze: S['StreakFreeze'] = {
      id: crypto.randomUUID(),
      status: 'available',
      source: 'purchase',
      purchased_at: iso(),
      used_on_habit: null,
      used_on_date: null,
      used_at: null,
    };
    gamificationDb.transactions.push({
      id: crypto.randomUUID(),
      amount: -wallet.streak_freeze_price,
      reason: 'freeze_purchase',
      habit: null,
      period_start: null,
      goal: null,
      horizon: null,
      streak_freeze: freeze.id,
      balance_after: wallet.balance,
      created_at: iso(),
    });
    return HttpResponse.json({ freeze, wallet: { ...wallet } }, { status: 201 });
  }),
  http.post('/store/goal-locks/{horizon}/repurchase', ({ params }) => {
    const open = mockDb.goalLocks.filter((lock) => lock.horizon === params.horizon);
    if (open.length === 0)
      return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    const price = open.reduce((sum, lock) => sum + lock.price, 0);
    const wallet = gamificationDb.wallet;
    if (wallet.balance < price) {
      return HttpResponse.json(problem(422, 'insufficient_coins', 'Not enough coins'), {
        status: 422,
      });
    }
    wallet.balance -= price;
    mockDb.goalLocks = mockDb.goalLocks.filter((lock) => lock.horizon !== params.horizon);
    gamificationDb.transactions.push({
      id: crypto.randomUUID(),
      amount: -price,
      reason: 'goal_lock_repurchase',
      habit: null,
      period_start: null,
      goal: null,
      horizon: null,
      streak_freeze: null,
      balance_after: wallet.balance,
      created_at: iso(),
    });
    return HttpResponse.json({ ...wallet });
  }),
  // The habit history adds the seeded failed day to the contract example, so the History tab of
  // the habit detail offers "Protect with a freeze" in `pnpm run dev:web` too (flow 19).
  http.get('/habits/{id}/history', ({ params }) => {
    const base = example<Page<S['PeriodResult']>>('getHabitHistory').results.map((result) => ({
      ...result,
      habit: params.id,
    }));
    const results = [
      ...gamificationDb.periods.filter((period) => period.habit === params.id),
      ...base,
    ];
    return HttpResponse.json({ count: results.length, next: null, previous: null, results });
  }),
  http.post('/habits/{id}/streak-freeze', async ({ params, request }) => {
    const body = await request.json();
    const period = gamificationDb.periods.find(
      (p) => p.habit === params.id && p.period_start === body.period_start,
    );
    if (!period) return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    if (period.protected_by_freeze) {
      return HttpResponse.json(problem(409, 'period_already_protected', 'Already protected'), {
        status: 409,
      });
    }
    if (gamificationDb.wallet.available_freezes === 0) {
      return HttpResponse.json(problem(422, 'freeze_not_available', 'No freeze'), { status: 422 });
    }
    gamificationDb.wallet.available_freezes -= 1;
    Object.assign(period, {
      protected_by_freeze: true,
      freeze_deadline: null,
      streak_after: period.streak_after + 1,
      updated_at: iso(),
    });
    return HttpResponse.json({
      period: { ...period },
      freeze: {
        id: crypto.randomUUID(),
        status: 'used',
        source: 'purchase',
        purchased_at: iso(),
        used_on_habit: period.habit,
        used_on_date: period.period_start,
        used_at: iso(),
      },
      current_streak: period.streak_after,
    });
  }),
  http.get('/milestones', ({ query }) => {
    const unseen = query.get('unseen') === 'true';
    const results = gamificationDb.milestones.filter((m) => !unseen || m.seen_at === null);
    return HttpResponse.json({ count: results.length, next: null, previous: null, results });
  }),
  http.post('/milestones/{id}/seen', ({ params }) => {
    const milestone = gamificationDb.milestones.find((m) => m.id === params.id);
    if (!milestone)
      return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    milestone.seen_at = iso();
    mockSeenMilestones.add(milestone.id);
    return HttpResponse.json({ ...milestone });
  }),
  http.get('/notifications', ({ query }) => {
    const unread = query.get('unread') === 'true';
    return HttpResponse.json(
      cursor(gamificationDb.notifications.filter((n) => !unread || n.read_at === null)),
    );
  }),
  http.post('/notifications/{id}/read', ({ params }) => {
    const notice = gamificationDb.notifications.find((n) => n.id === params.id);
    if (!notice) return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    notice.read_at ??= iso();
    return HttpResponse.json({ ...notice });
  }),
  http.post('/notifications/read-all', () => {
    for (const notice of gamificationDb.notifications) notice.read_at ??= iso();
    return HttpResponse.json(example<{ updated: number }>('readAllNotifications'));
  }),
];
