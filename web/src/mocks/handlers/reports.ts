import { HttpResponse } from 'msw';
import type { components } from '@/shared/api/schema.gen';
import { addDaysLocal, todayIn, weekInfo } from '@/shared/lib/dates';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';

type S = components['schemas'];

const ZONE = 'America/Bogota';
const read = new Map<string, string>();

/** The contract example moved to any closed week (Monday weeks in the mocks). */
function weekReport(start: string): S['Report'] {
  const base = example<S['Report']>('getReport');
  return {
    ...base,
    period_start: start,
    period_end: addDaysLocal(start, 6),
    week_number: weekInfo(start, 0).number,
    read_at: read.get(`week:${start}`) ?? null,
  };
}

/** Report mocks: a weekly report exists for every week that already closed. */
export const reportHandlers = [
  http.get('/reports', () => {
    const last = lastClosedWeek();
    const results = [0, 7, 14].map((back) => {
      const report = weekReport(addDaysLocal(last, -back));
      return {
        id: report.id ?? crypto.randomUUID(),
        horizon: report.horizon,
        period_start: report.period_start,
        period_end: report.period_end,
        week_number: report.week_number,
        summary: report.payload.summary,
        generated_at: report.generated_at,
        read_at: report.read_at,
      };
    });
    return HttpResponse.json({ next: null, previous: null, results });
  }),
  http.get('/reports/{horizon}/current', () =>
    HttpResponse.json(example<S['Report']>('getCurrentReport')),
  ),
  http.get('/reports/{horizon}/{period_start}', ({ params }) => {
    if (params.horizon !== 'week' || params.period_start > lastClosedWeek()) {
      return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    }
    return HttpResponse.json(weekReport(params.period_start));
  }),
  http.post('/reports/{horizon}/{period_start}/read', ({ params }) => {
    if (params.horizon !== 'week' || params.period_start > lastClosedWeek()) {
      return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    }
    const key = `week:${params.period_start}`;
    if (!read.has(key)) read.set(key, new Date().toISOString());
    return HttpResponse.json(weekReport(params.period_start));
  }),
];

/** Start of the last closed week (Monday weeks in the mocks), for the report notice. */
export function lastClosedWeek(): string {
  return addDaysLocal(weekInfo(todayIn(ZONE), 0).start, -7);
}
