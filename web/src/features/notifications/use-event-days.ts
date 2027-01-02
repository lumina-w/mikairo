import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import {
  EVENT_DAYS_KEY,
  type EventDays,
  eventDaysOf,
} from '@/features/notifications/local-notifications';
import { DAYS_AHEAD, useUpcomingEvents } from '@/features/sessions/use-session-blocks';
import { useOnline } from '@/shared/hooks/use-online';
import { addDaysLocal, todayIn } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/**
 * The days with an event of each series, for the reminders of calendar habits (R14). While
 * `needed` and online they are read from the calendar and kept on the device, which goes on with
 * the last ones it read when offline. Undefined while they load, null when none was ever read.
 */
export function useEventDays(
  timeZone: string | undefined,
  needed: boolean,
): EventDays | null | undefined {
  const online = useOnline();
  const yesterday = addDaysLocal(todayIn(timeZone ?? 'UTC'), -1);
  const enabled = needed && online && timeZone !== undefined;
  const { data } = useUpcomingEvents(yesterday, enabled);

  useEffect(() => {
    if (!enabled || !timeZone || !data) return;
    const from = addDaysLocal(yesterday, 1);
    const to = addDaysLocal(yesterday, DAYS_AHEAD);
    void db.ui_state.put({ key: EVENT_DAYS_KEY, value: eventDaysOf(data, from, to, timeZone) });
  }, [enabled, data, yesterday, timeZone]);

  return useLiveQuery(
    async () => ((await db.ui_state.get(EVENT_DAYS_KEY))?.value as EventDays | undefined) ?? null,
    [],
  );
}
