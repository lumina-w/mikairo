import { HttpResponse } from 'msw';
import type { components } from '@/shared/api/schema.gen';
import { addDaysLocal, todayIn, weekInfo } from '@/shared/lib/dates';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';

type S = components['schemas'];

const ZONE = 'America/Bogota';
const read = new Map<string, string>();

/** The contract example for any closed week, plus a calendar habit so the planned section shows. */
function reportFor(weekStart: string): S['WeeklyReport'] {
  const base = example<S['WeeklyReport']>('getWeeklyReport');
  const deepWork = example<{ results: S['Habit'][] }>('listHabits').results[1];
  return {
    ...base,
    week_start: weekStart,
    week_end: addDaysLocal(weekStart, 6),
    week_number: weekInfo(weekStart, 0).number,
    read_at: read.get(weekStart) ?? null,
    payload: {
      ...base.payload,
      habits: [
        ...base.payload.habits,
        {
          habit: deepWork?.id ?? '',
          title: deepWork?.title ?? '',
          kind: 'positive',
          unit: 'minutes',
          frequency: 'weekly',
          minimum: 240,
          target: 300,
          total_value: 210,
          daily_average: null,
          met_minimum: false,
          met_target: false,
          clean_days: null,
          due_days: null,
          protected_by_freeze: false,
          best_streak: 3,
          focus: { planned_minutes: 240, timer_minutes: 180, manual_minutes: 30 },
        },
      ],
    },
  };
}

/** Weekly report mocks: a report exists for every week that already closed. */
export const reportHandlers = [
  http.get('/reports/weekly/{week_start}', ({ params }) => {
    const current = weekInfo(todayIn(ZONE), 0).start;
    if (params.week_start >= current) {
      return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    }
    return HttpResponse.json(reportFor(params.week_start));
  }),
  http.post('/reports/weekly/{week_start}/read', ({ params }) => {
    if (!read.has(params.week_start)) read.set(params.week_start, new Date().toISOString());
    return HttpResponse.json(reportFor(params.week_start));
  }),
];

/** Start of the last closed week (Monday weeks in the mocks), for the weekly report notice. */
export function lastClosedWeek(): string {
  return addDaysLocal(weekInfo(todayIn(ZONE), 0).start, -7);
}
