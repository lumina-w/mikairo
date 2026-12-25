import { HttpResponse } from 'msw';
import { mockDb } from '@/mocks/handlers/habits';
import { http } from '@/mocks/http';

const MINUTE = 60_000;

/**
 * The startable block of a calendar habit (flow 16): the mock puts one in progress for every
 * linked calendar habit, from 10 minutes ago to 50 minutes from now, so a session can start.
 */
export const focusHandlers = [
  http.get('/focus/current-block', ({ query }) => {
    const habitId = query.get('habit') ?? '';
    const habit = mockDb.habits.find((item) => item.id === habitId);
    if (!habit || habit.link_type !== 'calendar' || habit.calendar_link_broken)
      return HttpResponse.json({ habit: habitId, instance: null });
    const now = Date.now();
    return HttpResponse.json({
      habit: habitId,
      instance: {
        id: `block-${habitId}`,
        series: habit.calendar_series ?? 'd18d9fa0-1c2e-4fd0-8b5c-6d7e8f9a0b1c',
        title: habit.calendar_series_detail?.title ?? 'Bloque de enfoque',
        start_at: new Date(now - 10 * MINUTE).toISOString(),
        end_at: new Date(now + 50 * MINUTE).toISOString(),
        is_all_day: false,
        status: 'confirmed' as const,
        linked_habits: [habitId],
      },
    });
  }),
];
