import { Timer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { components } from '@/shared/api/schema.gen';
import { isoWeekday } from '@/shared/lib/dates';
import { formatPercent } from '@/shared/lib/format';

/**
 * Desktop week strip (the "Esta semana" aside) from `Today.week_days`: one
 * request for the whole screen. Days after today show no percentage, since
 * nothing of them is evaluated yet.
 */
export function WeekStrip({
  days,
  today,
  locale,
}: {
  days: components['schemas']['Today']['week_days'];
  today: string;
  locale: string;
}) {
  const { t } = useTranslation('common');
  const short = t('weekdays.short', { returnObjects: true }) as string[];
  const long = t('weekdays.long', { returnObjects: true }) as string[];
  return (
    <section
      aria-label={t('nav.week')}
      className="rounded-card border border-border bg-surface p-4"
    >
      <ul className="grid grid-cols-7 gap-1">
        {days.map((day) => {
          const isToday = day.date === today;
          const completion = day.date <= today ? day.completion_rate : null;
          const pct = completion == null ? '' : formatPercent(completion, locale);
          return (
            <li
              key={day.date}
              aria-label={`${long[isoWeekday(day.date) - 1] ?? ''}${pct ? `: ${pct}` : ''}`}
              className={
                isToday
                  ? 'border-1.5 flex flex-col items-center gap-1 rounded-control border-primary bg-primary-soft py-2'
                  : 'flex flex-col items-center gap-1 rounded-control border border-dashed border-border py-2'
              }
            >
              <span className="text-xs font-semibold text-ink-2">
                {short[isoWeekday(day.date) - 1]}
              </span>
              <span className="min-h-4 text-2xs text-primary-soft-text tabular-nums">{pct}</span>
            </li>
          );
        })}
      </ul>
      <Link
        to="/week"
        className="mt-3 inline-flex min-h-tap items-center gap-1 text-sm font-semibold"
      >
        <Timer size={16} strokeWidth={1.75} aria-hidden="true" />
        {t('nav.week')}
      </Link>
    </section>
  );
}
