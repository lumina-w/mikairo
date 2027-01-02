import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import { addDaysLocal, type LocalDate } from '@/shared/lib/dates';

/** The days of calendar the server keeps ahead (`CALENDAR_WINDOW_FUTURE_DAYS`). */
export const DAYS_AHEAD = 60;
const MINUTE = 60_000;

function eventsOf(from: LocalDate, to: LocalDate) {
  return {
    queryKey: queryKeys.integrations.events({ from, to }),
    queryFn: () => unwrap(api.GET('/calendar/events', { params: { query: { from, to } } })),
  };
}

/**
 * The calendar events of a day, read every minute. The last answer stays on the device, so the
 * blocks are known offline too.
 */
export function useDayEvents(
  day: LocalDate,
  { enabled, background = false }: { enabled: boolean; background?: boolean },
) {
  return useQuery({
    ...eventsOf(day, day),
    enabled,
    refetchInterval: MINUTE,
    refetchIntervalInBackground: background,
  });
}

/** The events after a day, for the next block of each habit; the calendar syncs every 15 minutes. */
export function useUpcomingEvents(day: LocalDate, enabled: boolean) {
  return useQuery({
    ...eventsOf(addDaysLocal(day, 1), addDaysLocal(day, DAYS_AHEAD)),
    enabled,
    refetchInterval: 15 * MINUTE,
  });
}

/** The events of a week, today and the days already gone included. */
export function useWeekEvents(
  { start, end }: { start: LocalDate; end: LocalDate },
  enabled: boolean,
) {
  return useQuery({ ...eventsOf(start, end), enabled, refetchInterval: 15 * MINUTE });
}
