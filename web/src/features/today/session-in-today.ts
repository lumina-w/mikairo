import type { QueryClient } from '@tanstack/react-query';
import type { User } from '@/features/account/use-me';
import { withHabit } from '@/features/today/day-progress';
import { type Today, withTotal } from '@/features/today/use-today';
import { queryKeys } from '@/shared/api/query-keys';
import { deviceTimeZone, todayIn } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/**
 * Adds the time of a session that just ended to its habit in the cached Today, so its card moves
 * at once and offline; the server's answer replaces it (flow 16). A session across midnight is
 * left to the server, which splits it (R16).
 */
export async function addSessionToToday(client: QueryClient, sessionId: string): Promise<void> {
  const session = await db.focus_sessions.get(sessionId);
  const minutes = Math.floor((session?.focused_seconds ?? 0) / 60);
  if (!session?.ended_at || minutes === 0) return;
  const zone = client.getQueryData<User>(queryKeys.me.detail())?.timezone ?? deviceTimeZone();
  const day = todayIn(zone, new Date(session.started_at));
  if (todayIn(zone, new Date(session.ended_at)) !== day) return;
  client.setQueriesData<Today>({ queryKey: queryKeys.views.todays() }, (today) =>
    today?.date === day
      ? withHabit(today, session.habit, (item) =>
          withTotal(item, item.today.total_value + minutes, {
            logs_count: item.today.logs_count,
            focused_minutes: (item.today.focused_minutes ?? 0) + minutes,
          }),
        )
      : today,
  );
}
