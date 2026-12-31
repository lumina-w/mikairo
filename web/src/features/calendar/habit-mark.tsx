import { StatusControl, WeekTableMark } from '@mikairo/ui';
import type { DayMark } from '@/shared/lib/status-control';

export type Mark = Pick<DayMark, 'status' | 'type'>;

/** The mark of a day of a habit, the one of its cell in the week, for a dialog or an explanation. */
export function HabitMark({
  mark: { status, type },
  label,
  size = 'md',
}: {
  mark: Mark;
  label: string;
  /** 44 px, or 24 px beside a line of text; the word of a free day is always 44 px. */
  size?: 'sm' | 'md';
}) {
  if (status) return <StatusControl status={status} label={label} size={size} />;
  if (type === 'free') return <WeekTableMark type={type} label={label} text={label} size={size} />;
  return <WeekTableMark type={type ?? 'unscheduled'} label={label} size={size} />;
}
