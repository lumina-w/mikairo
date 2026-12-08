import { HttpResponse } from 'msw';
import type { components } from '@/shared/api/schema.gen';
import { addDaysLocal, todayIn, weekInfo, type LocalDate } from '@/shared/lib/dates';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';

type S = components['schemas'];
type Period = S['DashboardPeriod'];

const ZONE = 'America/Bogota';
const TREND = [0.74, 0.7, 0.72, 0.76, 0.73, 0.78, 0.75, 0.81];

function monthEnd(year: number, month: number): LocalDate {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${String(year)}-${String(month).padStart(2, '0')}-${String(last).padStart(2, '0')}`;
}

/** Range of the period that contains `anchor` (weeks start on Monday in the mocks). */
function rangeOf(period: Period, anchor: LocalDate): { start: LocalDate; end: LocalDate } {
  if (period === 'week') {
    const week = weekInfo(anchor, 0);
    return { start: week.start, end: week.end };
  }
  const year = Number(anchor.slice(0, 4));
  const month = Number(anchor.slice(5, 7));
  const first = period === 'month' ? month : Math.floor((month - 1) / 3) * 3 + 1;
  const last = period === 'month' ? month : first + 2;
  return {
    start: `${String(year)}-${String(first).padStart(2, '0')}-01`,
    end: monthEnd(year, last),
  };
}

function read(url: URL) {
  const period = (url.searchParams.get('period') ?? 'week') as Period;
  const today = todayIn(ZONE);
  const anchor = url.searchParams.get('anchor') ?? today;
  const range = rangeOf(period, anchor);
  return { period, today, current: anchor >= rangeOf(period, today).start, ...range };
}

/** Deterministic 0 to 4 level per date, so the year heatmap looks lived in. */
function levelOf(date: LocalDate): number {
  let hash = 0;
  for (const char of date) hash = (hash * 31 + char.charCodeAt(0)) % 997;
  return hash % 7 === 0 ? 0 : (hash % 4) + 1;
}

/** Dashboard mocks: the contract examples with the requested period, range and an 8-week trend. */
export const dashboardHandlers = [
  http.get('/dashboard/summary', ({ request }) => {
    const { period, start, end, current } = read(new URL(request.url));
    const body = example<S['DashboardSummary']>('getDashboardSummary');
    return HttpResponse.json({
      ...body,
      period,
      range_start: start,
      range_end: end,
      compliance_rate: current ? body.compliance_rate : 0.72,
    });
  }),
  ...(['habits', 'categories', 'planned-vs-logged', 'focus'] as const).map((panel) =>
    http.get(`/dashboard/${panel}`, ({ request }) => {
      const { period, start, end } = read(new URL(request.url));
      const id = {
        habits: 'getDashboardHabits',
        categories: 'getDashboardCategories',
        'planned-vs-logged': 'getDashboardPlannedVsLogged',
        focus: 'getDashboardFocus',
      }[panel];
      return HttpResponse.json({
        ...example<Record<string, unknown>>(id),
        period,
        range_start: start,
        range_end: end,
      } as never);
    }),
  ),
  http.get('/dashboard/trend', ({ request }) => {
    const { period, start, end } = read(new URL(request.url));
    const lastWeek = weekInfo(end, 0);
    const weeks = TREND.map((rate, index) => {
      const weekStart = addDaysLocal(lastWeek.start, (index - (TREND.length - 1)) * 7);
      return {
        week_start: weekStart,
        week_number: weekInfo(weekStart, 0).number,
        compliance_rate: rate,
        periods_due: 20,
        periods_met: Math.round(rate * 20),
      };
    });
    return HttpResponse.json({ period, range_start: start, range_end: end, weeks });
  }),
  http.get('/dashboard/heatmap', ({ query }) => {
    const year = Number(query.get('year'));
    const today = todayIn(ZONE);
    const days: S['DashboardHeatmap']['days'] = [];
    for (let date = `${String(year)}-01-01`; date <= `${String(year)}-12-31` && date <= today;) {
      const level = levelOf(date);
      const due = 4;
      const met = level === 4 ? 4 : level;
      days.push({ date, due, met, completion_rate: met / due, level });
      date = addDaysLocal(date, 1);
    }
    return HttpResponse.json({ year, days });
  }),
];
