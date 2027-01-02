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

const iso = (ms = Date.now()) => new Date(ms).toISOString();

/** The habits of today: one that is not due and one a freeze can protect (R19). */
function seedFreezeOptions(): S['StreakFreezeOption'][] {
  const [first, second] = example<Page<S['Habit']>>('listHabits').results;
  if (!first || !second) throw new Error('No Habit examples');
  return [
    { habit: first.id, title: first.title, can_protect: false, reason: 'freeze_day_not_due' },
    { habit: second.id, title: second.title, can_protect: true, reason: null },
  ];
}

const KIND_OF: Record<S['CoinTransaction']['reason'], S['TransactionKind']> = {
  habit_minimum: 'habits',
  habit_partial: 'habits',
  habit_target: 'habits',
  habit_failed: 'habits',
  focus_left: 'habits',
  goal_approved: 'goals',
  goal_failed: 'goals',
  freeze_purchase: 'purchases',
  goal_lock_repurchase: 'purchases',
  horizon_bonus: 'bonuses',
  adjustment: 'bonuses',
};

/** In-memory gamification state seeded from the contract examples. */
export const gamificationDb = {
  wallet: example<S['Wallet']>('getWallet'),
  transactions: example<Page<S['CoinTransaction']>>('listCoinTransactions').results,
  freezeOptions: seedFreezeOptions(),
  /** Newest first, as the server lists them. */
  freezeEvents: example<Page<S['StreakFreezeEvent']>>('listStreakFreezeEvents').results,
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
  http.get('/wallet/transactions', ({ query }) => {
    const page = Number(query.get('page') ?? 1);
    const size = Number(query.get('page_size') ?? 50);
    const kind = query.get('kind');
    const all = [...gamificationDb.transactions]
      .reverse()
      .filter((row) => !kind || KIND_OF[row.reason] === kind);
    return HttpResponse.json({
      count: all.length,
      next: null,
      previous: null,
      results: all.slice((page - 1) * size, page * size),
    });
  }),
  http.get('/store/streak-freezes/today', () => {
    const today = todayIn('America/Bogota');
    return HttpResponse.json({
      date: today,
      closes_at: `${addDaysLocal(today, 1)}T05:00:00Z`,
      habits: gamificationDb.freezeOptions,
    });
  }),
  http.get('/store/streak-freezes/events', ({ query }) => {
    const page = Number(query.get('page') ?? 1);
    const size = Number(query.get('page_size') ?? 50);
    const all = gamificationDb.freezeEvents;
    return HttpResponse.json({
      count: all.length,
      next: null,
      previous: null,
      results: all.slice((page - 1) * size, page * size),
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
    gamificationDb.freezeEvents.unshift({
      freeze: freeze.id,
      event: 'purchase',
      occurred_at: iso(),
      habit: null,
      date: null,
    });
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
  http.post('/habits/{id}/streak-freeze', async ({ params, request }) => {
    const body = await request.json();
    const option = gamificationDb.freezeOptions.find((item) => item.habit === params.id);
    if (!option) return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    if (body.period_start !== todayIn('America/Bogota'))
      return HttpResponse.json(problem(422, 'freeze_not_today', 'Not today'), { status: 422 });
    if (option.reason)
      return HttpResponse.json(problem(422, option.reason, 'Not possible'), { status: 422 });
    if (gamificationDb.wallet.available_freezes === 0) {
      return HttpResponse.json(problem(422, 'freeze_not_available', 'No freeze'), { status: 422 });
    }
    gamificationDb.wallet.available_freezes -= 1;
    gamificationDb.freezeOptions = gamificationDb.freezeOptions.map((item) =>
      item === option ? { ...item, can_protect: false, reason: 'period_already_protected' } : item,
    );
    const freeze = crypto.randomUUID();
    gamificationDb.freezeEvents.unshift({
      freeze,
      event: 'used',
      occurred_at: iso(),
      habit: option.habit,
      date: body.period_start,
    });
    return HttpResponse.json({
      freeze: {
        id: freeze,
        status: 'used',
        source: 'purchase',
        purchased_at: iso(),
        used_on_habit: option.habit,
        used_on_date: body.period_start,
        used_at: iso(),
      },
      current_streak: 6,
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
