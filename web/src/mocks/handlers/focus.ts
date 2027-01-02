import { HttpResponse } from 'msw';
import { mockDb } from '@/mocks/handlers/habits';
import { http } from '@/mocks/http';
import { todayIn } from '@/shared/lib/dates';

const MINUTE = 60_000;
/** The time zone of the mocked account. */
const mockZone = 'America/Bogota';

/**
 * The startable block of a calendar habit (flow 16): the mock puts one in progress for every
 * linked calendar habit, from 10 minutes ago to 50 minutes from now, so a session can start.
 */
export const focusHandlers = [
  // Today, one block after another with the first in progress, also in a range that holds today;
  // after today, one a habit tomorrow.
  http.get('/calendar/events', ({ query }) => {
    const later = (query.get('from') ?? '') > todayIn(mockZone);
    const base = Date.now() + (later ? 24 * 60 * MINUTE : 0);
    const linked = mockDb.habits.filter(
      (item) =>
        item.link_type === 'calendar' && item.status === 'active' && !item.calendar_link_broken,
    );
    return HttpResponse.json(
      linked.map((habit, index) => ({
        id: `block-${habit.id}${later ? '-next' : ''}`,
        series: habit.calendar_series ?? `series-${habit.id}`,
        title: habit.calendar_series_detail?.title ?? 'Bloque de enfoque',
        start_at: new Date(base + (index * 60 - 10) * MINUTE).toISOString(),
        end_at: new Date(base + (index * 60 + 50) * MINUTE).toISOString(),
        is_all_day: false,
        status: 'confirmed' as const,
        linked_habits: [habit.id],
      })),
    );
  }),
  http.get('/focus/current-block', ({ query }) => {
    const habitId = query.get('habit') ?? '';
    const habit = mockDb.habits.find((item) => item.id === habitId);
    if (!habit || habit.link_type !== 'calendar' || habit.calendar_link_broken)
      return HttpResponse.json({ habit: habitId, instance: null, overlaps_with: null });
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
      overlaps_with: null,
    });
  }),
];
