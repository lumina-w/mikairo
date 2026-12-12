import type { components } from '@/shared/api/schema.gen';
import { formatLocalDate } from '@/shared/lib/dates';
import { capitalizeFirst, formatPercent } from '@/shared/lib/format';
import { CalendarDayRow } from '@/shared/ui/molecules/calendar-day-row';

export function CalendarDayList({
  days,
  locale,
  onOpen,
}: {
  days: components['schemas']['CalendarMonth']['days'];
  locale: string;
  onOpen: (date: string) => void;
}) {
  return (
    <ul className="divide-y divide-border rounded-card border border-border bg-surface">
      {days.map((d) => (
        <li key={d.date}>
          <CalendarDayRow
            label={capitalizeFirst(
              formatLocalDate(d.date, locale, { weekday: 'long', day: 'numeric' }),
              locale,
            )}
            value={
              d.due === 0
                ? '-'
                : `${d.met}/${d.due} · ${formatPercent(d.completion_rate ?? 0, locale)}`
            }
            onClick={() => onOpen(d.date)}
          />
        </li>
      ))}
    </ul>
  );
}
