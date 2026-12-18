import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';

export type DayDot = 'done' | 'scheduled' | 'not-scheduled';

/**
 * Progress of a weekly or monthly habit (Habit: PeriodCounter): seven day dots
 * for a week, an 8 segment bar for a month, and the "2/3 esta semana" label.
 */
export function PeriodCounter({
  period,
  done,
  target,
  days,
  size = 28,
}: {
  period: 'week' | 'month';
  done: number;
  target: number;
  /** Week only: one entry per day starting on the user's week start. */
  days?: { label: string; name: string; state: DayDot }[];
  size?: 28 | 36;
}) {
  const { t } = useTranslation('common');
  const label = `${done}/${target} ${period === 'week' ? t('periods.thisWeek') : t('periods.thisMonth')}`;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      {period === 'week' && days ? (
        <ul className="flex gap-0.75" aria-label={label}>
          {days.map((day) => (
            <li
              key={day.name}
              aria-label={`${day.name}: ${day.state === 'done' ? t('status.doneToday') : day.state === 'scheduled' ? t('status.scheduled') : t('status.notScheduled')}`}
              className={cn(
                'inline-flex items-center justify-center rounded-full text-xs font-semibold',
                size === 36 ? 'size-9' : 'size-7',
                day.state === 'done' && 'bg-success text-success-on',
                day.state === 'scheduled' && 'border-1.5 border-ink-3 text-ink-2',
                day.state === 'not-scheduled' && 'text-ink-3',
              )}
            >
              {day.state === 'done' ? (
                <Check size={14} strokeWidth={2.5} aria-hidden="true" />
              ) : (
                <span aria-hidden="true">{day.label}</span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex h-2 min-w-32 flex-1 gap-1" aria-hidden="true">
          {Array.from({ length: Math.max(target, 1) }, (_, i) => (
            <span
              key={i}
              className={cn('flex-1 rounded-full', i < done ? 'bg-success' : 'bg-track')}
            />
          ))}
        </div>
      )}
      <span className="flex-none text-caption font-semibold whitespace-nowrap text-ink">
        {label}
      </span>
    </div>
  );
}
