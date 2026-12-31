import { StatusControl, WeekTableMark } from '@mikairo/ui';
import type { DayMark } from '@/shared/lib/status-control';

/** The mark of a day of a habit, the one of its cell in the week, for a row of a dialog. */
export function HabitMark({ mark: { status, type }, label }: { mark: DayMark; label: string }) {
  if (status) return <StatusControl status={status} label={label} />;
  if (type === 'free') return <WeekTableMark type={type} label={label} text={label} />;
  return <WeekTableMark type={type ?? 'unscheduled'} label={label} />;
}
