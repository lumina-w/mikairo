import type { Today } from '@/features/today/use-today';

type CalendarBlock = Today['calendar_blocks'][number];

/** Whether a session of the block can start, or why not. */
export type BlockStart = 'clash' | 'ended' | 'later' | 'noHabit' | 'open' | 'past' | 'soon';

/** A session starts from 5 minutes before its block (R15). */
const EARLY_MS = 5 * 60_000;

/**
 * Whether a block is running. The server says it when it answers (`readAt`); from then on its end
 * is the clock's.
 */
export function blockRuns(
  { in_progress: inProgress, end_at: end }: Pick<CalendarBlock, 'end_at' | 'in_progress'>,
  now: number,
  readAt: number,
): boolean {
  return inProgress && (now < Date.parse(end) || readAt >= Date.parse(end));
}

/**
 * The block of another habit that shares time with this one and starts first; the id decides
 * between two that start together. Only that one takes a session (R15).
 */
export function blockInTheWay(
  block: CalendarBlock,
  blocks: readonly CalendarBlock[],
): CalendarBlock | undefined {
  const [start, end] = [Date.parse(block.start_at), Date.parse(block.end_at)];
  return blocks
    .filter((other) => {
      const from = Date.parse(other.start_at);
      return (
        other.habits.length > 0 &&
        other.series !== block.series &&
        from < end &&
        Date.parse(other.end_at) > start &&
        (from < start || (from === start && other.instance < block.instance))
      );
    })
    .sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at))[0];
}

/** Whether a session of a block of today can start now, or why not. */
export function blockStart(
  block: CalendarBlock,
  now: number,
  blocks: readonly CalendarBlock[] = [],
): Exclude<BlockStart, 'later' | 'past'> {
  if (block.habits.length === 0) return 'noHabit';
  const over = !block.in_progress && now >= Date.parse(block.end_at);
  if (!over && blockInTheWay(block, blocks)) return 'clash';
  if (block.in_progress) return 'open';
  if (now >= Date.parse(block.end_at)) return 'ended';
  return now >= Date.parse(block.start_at) - EARLY_MS ? 'open' : 'soon';
}

/** The block in progress, then the next ones by hour, then those already over. */
export function blocksInOrder(blocks: readonly CalendarBlock[], now: number): CalendarBlock[] {
  const rank = (block: CalendarBlock) =>
    block.in_progress ? 0 : Date.parse(block.end_at) > now ? 1 : 2;
  return [...blocks].sort(
    (a, b) => rank(a) - rank(b) || Date.parse(a.start_at) - Date.parse(b.start_at),
  );
}
