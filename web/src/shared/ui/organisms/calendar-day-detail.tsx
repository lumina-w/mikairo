import { useTranslation } from 'react-i18next';
import type { components } from '@/shared/api/schema.gen';
import { cn } from '@/shared/lib/cn';
import { formatInstant, formatLocalDate } from '@/shared/lib/dates';
import { capitalizeFirst, formatNumber, formatPercent } from '@/shared/lib/format';
import { DayStatusMark } from '@/shared/ui/atoms/day-status';
import { dayStatusStyle } from '@/shared/ui/atoms/day-status-style';

export function CalendarDayDetail({
  detail,
  date,
  embedded,
  timezone,
  locale,
}: {
  detail: components['schemas']['CalendarDay'];
  date: string;
  embedded: boolean;
  timezone: string;
  locale: string;
}) {
  const { t } = useTranslation(['calendar', 'common']);
  const habits = detail.habits;
  const done = habits.filter(
    (h) => h.status === 'minimum' || h.status === 'target' || h.status === 'protected',
  ).length;
  return (
    <section
      aria-label={formatLocalDate(date, locale, { day: 'numeric', month: 'long' })}
      className={cn(
        'flex flex-col gap-4',
        !embedded && 'rounded-card border border-border bg-surface p-4',
      )}
    >
      {!embedded ? (
        <h2 className="text-md font-semibold text-ink">
          {capitalizeFirst(
            formatLocalDate(date, locale, { weekday: 'long', day: 'numeric', month: 'long' }),
            locale,
          )}
        </h2>
      ) : null}
      <p className="text-sm text-ink-2">
        {t('day.summary', {
          done,
          total: habits.length,
          percent: habits.length ? formatPercent(done / habits.length, locale) : '-',
        })}
      </p>
      <div className="flex flex-col gap-2">
        <h3 className="text-xs font-semibold tracking-wide text-ink-2 uppercase">
          {t('day.habits')}
        </h3>
        <ul className="flex flex-col gap-2">
          {habits.map((item) => (
            <li key={item.habit.id} className="flex items-center gap-3">
              <DayStatusMark status={item.status} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">
                  {item.habit.title}
                </span>
                <span className="block text-xs text-ink-2">
                  {t(`common:${dayStatusStyle[item.status].labelKey}`)}
                  {item.total_value ? ` · ${formatNumber(item.total_value, locale)}` : ''}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      {detail.events.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold tracking-wide text-ink-2 uppercase">
            {t('day.blocks')}
          </h3>
          <ul className="flex flex-col gap-1 text-sm text-ink">
            {detail.events.map((event) => (
              <li key={event.id} className="flex justify-between gap-3">
                <span className="truncate">{event.title}</span>
                <span className="flex-none text-ink-2 tabular-nums">
                  {formatInstant(event.start_at, timezone, locale, {
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                  –
                  {formatInstant(event.end_at, timezone, locale, {
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
