import { useEffect } from 'react';
import { useMe } from '@/features/account/use-me';
import { blocksOf, startableBlock } from '@/features/sessions/session-blocks';
import { useSessionStore } from '@/features/sessions/session-store';
import { useNow } from '@/features/sessions/use-now';
import { useDayEvents } from '@/features/sessions/use-session-blocks';
import { useOnline } from '@/shared/hooks/use-online';
import { todayIn } from '@/shared/lib/dates';

/**
 * Keeps the running session on the real end of its block (flow 16, step 5): an event made longer
 * or shorter in the calendar moves it, and a session started offline takes the block it began in.
 * Answers whether that end is the last word of the calendar, so the session can close on it.
 */
export function useFollowBlock(): boolean {
  const active = useSessionStore((store) => store.active);
  const followBlock = useSessionStore((store) => store.followBlock);
  const online = useOnline();
  const me = useMe();
  const now = useNow(active !== null);
  const reads = active !== null && online && me.data !== undefined;
  const { data, dataUpdatedAt, isError, isFetching, refetch } = useDayEvents(
    todayIn(me.data?.timezone ?? 'UTC'),
    { enabled: reads, background: true },
  );

  // An answer from before the start may be older than the end the session took.
  const events = active && data && dataUpdatedAt >= active.startedAt ? data : [];
  const instance =
    active &&
    (active.eventInstance ??
      startableBlock(
        active.habitId,
        blocksOf(events, [active.habitId], active.startedAt),
        active.startedAt,
      )?.block.instance);
  const event = events.find((item) => item.id === instance);
  const eventId = event?.id;
  const end = event ? Date.parse(event.end_at) : null;
  const known = active?.blockEnd ?? null;
  const moved = end !== null && (end !== known || active?.eventInstance !== eventId);

  useEffect(() => {
    if (moved && eventId) void followBlock(eventId, end);
  }, [moved, eventId, end, followBlock]);

  const over = known !== null && now >= known;
  // The account may still be loading when the app opens again: its calendar is not read yet.
  const unreadable = active === null || !online || me.isError || isError;
  const checked = unreadable || (known !== null && dataUpdatedAt >= known);
  useEffect(() => {
    if (over && reads && !checked && !isFetching) void refetch();
  }, [over, reads, checked, isFetching, refetch]);

  return checked && !moved;
}
