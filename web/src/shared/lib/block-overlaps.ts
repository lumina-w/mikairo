interface TimedBlock {
  title: string;
  start_at: string;
  end_at: string;
  /** Only the events of the calendar carry it; the blocks of Today are never all-day. */
  is_all_day?: boolean;
}

/**
 * The titles of the other blocks that share some time with `block`, by start and each once. A
 * block that ends when the next one starts does not overlap it, and all-day events never do: they
 * mark the day, not an hour of it.
 */
export function overlappingTitles(block: TimedBlock, blocks: readonly TimedBlock[]): string[] {
  const span = ({ start_at, end_at }: TimedBlock) =>
    [Date.parse(start_at), Date.parse(end_at)] as const;
  const timed = (item: TimedBlock) => {
    const [start, end] = span(item);
    return !item.is_all_day && start < end;
  };
  if (!timed(block)) return [];
  const [start, end] = span(block);
  const titles = blocks
    .filter((other) => {
      const [otherStart, otherEnd] = span(other);
      return other !== block && timed(other) && start < otherEnd && otherStart < end;
    })
    .sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at))
    .map((other) => other.title);
  return [...new Set(titles)];
}
