import { HttpResponse } from 'msw';
import { groupOf, pooledState, requiredFor, type ReportHabit } from '@/features/reports/r29-group';
import { heatLevel } from '@/features/reports/report-view';
import { reportEndOf, reportStartOf, shiftReport } from '@/features/reports/report-periods';
import { isReportHorizon as isHorizon } from '@/features/reports/use-reports';
import type { components } from '@/shared/api/schema.gen';
import { addDaysLocal, todayIn, weekInfo } from '@/shared/lib/dates';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';

type S = components['schemas'];
type Horizon = S['ReportHorizon'];

const ZONE = 'America/Bogota';
/** How many closed periods each horizon lists (Monday weeks in the mocks). */
const HISTORY: Record<Horizon, number> = { week: 8, month: 4, quarter: 2, year: 1 };
const read = new Map<string, string>();

const tree = example<S['LifeAreaTree'][]>('getLifeAreaTree');
const SUBCATEGORY = tree[0]?.categories[0]?.subcategories[0]?.id ?? '';
const GOAL = example<S['Goal'][]>('listGoals')[0];
const LABEL = example<{ results: S['Label'][] }>('listLabels').results[0]?.id ?? null;

const startOf = (horizon: Horizon, date: string) => reportStartOf(horizon, date, 0);
const endOf = reportEndOf;
const currentStart = (horizon: Horizon) => startOf(horizon, todayIn(ZONE));

function datesOf(start: string, end: string): string[] {
  const out: string[] = [];
  for (let day = start; day <= end; day = addDaysLocal(day, 1)) out.push(day);
  return out;
}

/** The weeks whose fourth day falls in the period (decision 5). */
function weeksOf(start: string, end: string): S['ReportWeekLink'][] {
  const out: S['ReportWeekLink'][] = [];
  for (let week = weekInfo(start, 0).start; week <= end; week = addDaysLocal(week, 7)) {
    const fourth = addDaysLocal(week, 3);
    if (fourth >= start && fourth <= end)
      out.push({
        period_start: week,
        period_end: addDaysLocal(week, 6),
        week_number: weekInfo(week, 0).number,
      });
  }
  return out;
}

function periodsIn(horizon: Horizon, start: string, end: string): S['ReportMonthLink'][] {
  const out: S['ReportMonthLink'][] = [];
  for (let first = start; first <= end; first = shiftReport(horizon, first, 1))
    out.push({ period_start: first, period_end: endOf(horizon, first) });
  return out;
}

/** One habit line: day states from a fixed pattern, figures pooled from them (R29). */
function line(
  habit: Partial<ReportHabit> & Pick<ReportHabit, 'habit' | 'title'>,
  dates: string[],
  missEvery: number,
): ReportHabit {
  const days = dates.map((date, index) => ({
    date,
    state: index % missEvery === missEvery - 1 ? 'failed' : index % 2 ? 'target' : 'minimum',
    protected: false,
  })) as ReportHabit['days'];
  const due = days.length;
  const met = days.filter((day) => day.state !== 'failed').length;
  const atTarget = days.filter((day) => day.state === 'target').length;
  const result = pooledState(due, met, atTarget);
  return {
    ...habitBase,
    days,
    due,
    met,
    at_target: atTarget,
    required: requiredFor(due),
    result: result ?? 'failed',
    compliance_pct: due ? Math.round((met * 10000) / due) / 100 : null,
    best_streak: missEvery - 1,
    coins: met * 5,
    ...habit,
  };
}

const habitBase: ReportHabit = {
  ...(example<S['Report']>('getReport').payload.habits[0] as ReportHabit),
  subcategory: SUBCATEGORY,
  days: [],
};

function linesOf(horizon: Horizon, start: string, end: string): ReportHabit[] {
  const dates = datesOf(start, end > todayIn(ZONE) ? addDaysLocal(todayIn(ZONE), -1) : end);
  const weeks = horizon === 'week' ? [start] : weeksOf(start, end).map((week) => week.period_start);
  const water = line(
    {
      habit: 'mock-water',
      title: 'Tomar agua',
      total_value: dates.length * 2100,
      average_value: 2100,
    },
    dates,
    7,
  );
  const work = line(
    {
      habit: 'mock-deep-work',
      title: 'Trabajo profundo',
      unit: 'minutes',
      goal: GOAL?.id ?? null,
      total_value: dates.length * 80,
      average_value: 80,
      time: { focused_minutes: dates.length * 80, scheduled_minutes: dates.length * 90 },
      plan: {
        sessions: dates.length,
        items_planned: dates.length * 3,
        items_done: dates.length * 2,
        items_moved: dates.length,
        backlog_done: Math.ceil(dates.length / 2),
      },
    },
    dates,
    4,
  );
  const run = line(
    {
      habit: 'mock-run',
      title: 'Correr',
      unit: 'meters',
      goal: GOAL?.id ?? null,
      total_value: dates.length * 3000,
      average_value: 3000,
      extra: {
        unit: 'minutes',
        total: dates.length * 18,
        logs: dates.length,
        average_per_log: 18,
        average_per_day: 18,
        trend: weeks.map((week, index) => ({ period_start: week, value: 100 + index * 12 })),
        pace_min_per_km: 6,
      },
    },
    dates,
    3,
  );
  const smoke = line(
    {
      habit: 'mock-no-smoke',
      title: 'No fumar',
      polarity: 'quit',
      kind: 'negative',
      unit: 'yes_no',
      label: LABEL,
    },
    dates,
    10,
  );
  const lines = [water, work, run, smoke];
  if (horizon === 'week' || horizon === 'month')
    lines.push({
      ...habitBase,
      habit: 'mock-quarterly',
      title: 'Revisión trimestral',
      frequency: 'quarterly',
      result: 'not_evaluated',
      source: null,
      due: 0,
      met: 0,
      at_target: 0,
      required: null,
      compliance_pct: null,
      days: [],
      coins: 0,
    });
  return lines;
}

function reportOf(horizon: Horizon, start: string): S['Report'] {
  const end = endOf(horizon, start);
  const habits = linesOf(horizon, start, end);
  const area = tree[0];
  const category = area?.categories[0];
  const keys: [S['ReportGroup']['kind'], string][] = [
    ['polarity', 'build'],
    ['polarity', 'quit'],
    ...(area ? [['area', area.key] as [S['ReportGroup']['kind'], string]] : []),
    ...(category ? [['category', category.key] as [S['ReportGroup']['kind'], string]] : []),
    ['subcategory', SUBCATEGORY],
    ...(GOAL ? [['goal', GOAL.id] as [S['ReportGroup']['kind'], string]] : []),
    ...(LABEL ? [['label', LABEL] as [S['ReportGroup']['kind'], string]] : []),
  ];
  const groups = keys.flatMap(([kind, key]) => {
    const chosen = habits.filter(
      (item) => (item as unknown as Record<string, unknown>)[kind] === key,
    );
    return chosen.length ? [{ kind, key, ...groupOf(chosen) }] : [];
  });
  const heatmap = datesOf(start, end).map((date) => {
    const days = habits.flatMap((item) => item.days.filter((day) => day.date === date));
    const met = days.filter((day) => day.state !== 'failed').length;
    return { date, due: days.length, met, level: heatLevel(met, days.length) };
  });
  const summary = groupOf(habits);
  const live = start === currentStart(horizon);
  const goals: S['ReportGoal'][] = GOAL
    ? [
        {
          goal: GOAL.id,
          title: GOAL.title,
          horizon: GOAL.horizon,
          period_start: GOAL.period_start,
          period_end: GOAL.period_end,
          subgoal_of: null,
          area: GOAL.area,
          category: null,
          status: live ? 'active' : 'approved',
          progress_pct: live ? 45 : 100,
          expected_pct: live ? 52 : 100,
        },
      ]
    : [];
  return {
    id: live ? null : `00000000-0000-4000-8000-${start.replaceAll('-', '').padStart(12, '0')}`,
    horizon,
    period_start: start,
    period_end: end,
    week_number: horizon === 'week' ? weekInfo(start, 0).number : null,
    in_progress: live,
    payload: {
      summary,
      habits,
      groups,
      heatmap,
      goals,
      coins: { earned: summary.coins, freezes_used: 0 },
      breakdown: {
        weeks: horizon === 'month' || horizon === 'quarter' ? weeksOf(start, end) : [],
        months: horizon === 'quarter' || horizon === 'year' ? periodsIn('month', start, end) : [],
        quarters: horizon === 'year' ? periodsIn('quarter', start, end) : [],
      },
    },
    generated_at: `${addDaysLocal(end, 1)}T06:00:00Z`,
    read_at: live ? null : (read.get(`${horizon}:${start}`) ?? null),
  };
}

/** A closed period of the horizon: a period start before the open one. */
function closed(horizon: Horizon, start: string): boolean {
  return startOf(horizon, start) === start && start < currentStart(horizon);
}

/** The newest closed periods are unread until opened; older ones count as read. */
function seedRead(horizon: Horizon, start: string, index: number) {
  const key = `${horizon}:${start}`;
  if (index > 0 && !read.has(key))
    read.set(key, `${addDaysLocal(endOf(horizon, start), 2)}T12:00:00Z`);
}

/** Report mocks (flow 17): stored reports of the last closed periods and the live preview. */
export const reportHandlers = [
  http.get('/reports', ({ request }) => {
    const horizon = new URL(request.url).searchParams.get('horizon');
    if (!isHorizon(horizon))
      return HttpResponse.json(problem(400, 'validation_error', 'Invalid horizon'), {
        status: 400,
      });
    const current = currentStart(horizon);
    const results = Array.from({ length: HISTORY[horizon] }, (_, index) => {
      const start = shiftReport(horizon, current, -(index + 1));
      seedRead(horizon, start, index);
      const report = reportOf(horizon, start);
      return {
        id: report.id ?? '',
        horizon,
        period_start: start,
        period_end: report.period_end,
        week_number: report.week_number,
        summary: report.payload.summary,
        generated_at: report.generated_at,
        read_at: report.read_at,
      };
    });
    return HttpResponse.json({ next: null, previous: null, results });
  }),
  http.get('/reports/{horizon}/current', ({ params }) => {
    if (!isHorizon(params.horizon))
      return HttpResponse.json(problem(400, 'validation_error', 'Invalid horizon'), {
        status: 400,
      });
    return HttpResponse.json(reportOf(params.horizon, currentStart(params.horizon)));
  }),
  http.get('/reports/{horizon}/{period_start}', ({ params }) => {
    if (!isHorizon(params.horizon) || !closed(params.horizon, params.period_start))
      return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    return HttpResponse.json(reportOf(params.horizon, params.period_start));
  }),
  http.post('/reports/{horizon}/{period_start}/read', ({ params }) => {
    if (!isHorizon(params.horizon) || !closed(params.horizon, params.period_start))
      return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    const key = `${params.horizon}:${params.period_start}`;
    if (!read.has(key)) read.set(key, new Date().toISOString());
    return HttpResponse.json(reportOf(params.horizon, params.period_start));
  }),
];

/** Start of the last closed week (Monday weeks in the mocks), for the report notice. */
export function lastClosedWeek(): string {
  return addDaysLocal(weekInfo(todayIn(ZONE), 0).start, -7);
}
