import { type BlockStart, blockInTheWay, blockStart } from '@/features/today/today-order';
import type { Today } from '@/features/today/use-today';
import type { components } from '@/shared/api/schema.gen';

export type CalendarEvent = components['schemas']['CalendarEventInstance'];
type FocusSession = components['schemas']['FocusSession'];

/** A session that kept its time: one still running or left without saving counts nowhere. */
export const isClosed = ({
  is_deleted: deleted,
  status,
}: Pick<FocusSession, 'is_deleted' | 'status'>): boolean =>
  !deleted && (status === 'completed' || status === 'interrupted');

/** A calendar event that feeds at least one active habit, in the shape of the blocks of Today. */
export type SessionBlock = Today['calendar_blocks'][number];

/** How a block of today stands: running, still to come, worked on or gone without a session. */
export type BlockState = 'done' | 'live' | 'missed' | 'pending';

export interface StartableBlock {
  block: SessionBlock;
  start: Extract<BlockStart, 'clash' | 'open'>;
  /** The title of the block in its way (R15). */
  clash?: string;
}

/** The blocks of the given habits, by start; all-day events take no session. */
export function blocksOf(
  events: readonly CalendarEvent[],
  habitIds: readonly string[],
  now: number,
): SessionBlock[] {
  return events
    .filter((event) => !event.is_all_day && event.status !== 'cancelled')
    .map((event) => ({
      instance: event.id,
      series: event.series,
      title: event.title,
      start_at: event.start_at,
      end_at: event.end_at,
      in_progress: Date.parse(event.start_at) <= now && now < Date.parse(event.end_at),
      habits: event.linked_habits.filter((id) => habitIds.includes(id)),
    }))
    .filter((block) => block.habits.length > 0)
    .sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at));
}

/**
 * The block a session of the habit belongs to now: `open`, or `clash` with the block in its way.
 * Undefined outside the hour of its blocks (R15).
 */
export function startableBlock(
  habitId: string,
  blocks: readonly SessionBlock[],
  now: number,
): StartableBlock | undefined {
  // Asked without the other blocks: with them, a clash answers before its hour has come.
  const block = blocks.find(
    (item) => item.habits.includes(habitId) && blockStart(item, now) === 'open',
  );
  if (!block) return undefined;
  const other = blockInTheWay(block, blocks);
  return other ? { block, start: 'clash', clash: other.title } : { block, start: 'open' };
}

/** The next block of the habit that has not started. */
export function nextBlock(
  habitId: string,
  blocks: readonly SessionBlock[],
  now: number,
): SessionBlock | undefined {
  return blocks.find((block) => block.habits.includes(habitId) && Date.parse(block.start_at) > now);
}

/** The state of a block and its minutes, focused against planned (R17). */
export function blockProgress(
  block: SessionBlock,
  sessions: readonly FocusSession[],
  now: number,
): { state: BlockState; focused: number; planned: number } {
  const seconds = sessions
    .filter((session) => isClosed(session) && session.event_instance === block.instance)
    .reduce((total, session) => total + session.focused_seconds, 0);
  const focused = Math.floor(seconds / 60);
  const [start, end] = [Date.parse(block.start_at), Date.parse(block.end_at)];
  const ended: BlockState = focused > 0 ? 'done' : 'missed';
  const state: BlockState = block.in_progress ? 'live' : now < start ? 'pending' : ended;
  return { state, focused, planned: Math.round((end - start) / 60_000) };
}
