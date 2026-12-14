import { useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { components } from '@/shared/api/schema.gen';
import { cn } from '@/shared/lib/cn';
import {
  addDaysLocal,
  formatLocalDate,
  weekDates,
  weekStartFor,
  weekdayIndex,
  type WeekStartDay,
} from '@/shared/lib/dates';
import { formatPercent } from '@/shared/lib/format';
import { heatLevel } from '@/shared/ui/organisms/heat-level';

const heatBg = ['bg-heat-0', 'bg-heat-1', 'bg-heat-2', 'bg-heat-3', 'bg-heat-4'] as const;

export function CalendarGrid({
  days,
  month,
  selectedDay,
  today,
  title,
  locale,
  weekStartDay,
  onOpen,
}: {
  days: components['schemas']['CalendarMonth']['days'];
  month: string;
  selectedDay: string | null;
  today: string;
  title: string;
  locale: string;
  weekStartDay: WeekStartDay;
  onOpen: (date: string) => void;
}) {
  const { t } = useTranslation(['calendar', 'common']);
  const [year, monthNumber] = month.split('-').map(Number) as [number, number];
  const [focusDate, setFocusDate] = useState<string>(
    selectedDay ?? (today.startsWith(month) ? today : `${month}-01`),
  );
  const cellRefs = useRef(new Map<string, HTMLButtonElement>());
  const byDate = new Map(days.map((d) => [d.date, d]));
  const first = `${month}-01`;
  const gridStart = weekStartFor(first, weekStartDay);
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const lastDay = `${month}-${String(daysInMonth).padStart(2, '0')}`;
  const weeks: string[][] = [];
  for (let start = gridStart; start <= lastDay; start = addDaysLocal(start, 7))
    weeks.push(weekDates(start));
  const short = t('common:weekdays.short', { returnObjects: true }) as string[];
  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, date: string) {
    const index = weekdayIndex(date);
    const offset = (index - weekStartDay + 7) % 7;
    const moves: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: 7,
      ArrowUp: -7,
      Home: -offset,
      End: 6 - offset,
    };
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onOpen(date);
      return;
    }
    const delta = moves[event.key];
    if (delta === undefined) return;
    event.preventDefault();
    const next = addDaysLocal(date, delta);
    if (!next.startsWith(month)) return;
    setFocusDate(next);
    cellRefs.current.get(next)?.focus();
  }

  const dayLabel = (date: string) => {
    const info = byDate.get(date);
    return t('dayAria', {
      date: formatLocalDate(date, locale, { day: 'numeric', month: 'long' }),
      percent: info?.completion_rate == null ? '-' : formatPercent(info.completion_rate, locale),
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <div role="grid" aria-label={title} className="flex flex-col gap-1">
        <div role="row" className="grid grid-cols-7 gap-1">
          {weekDates(gridStart).map((date) => (
            <span
              key={date}
              role="columnheader"
              className="py-1 text-center text-xs font-semibold text-ink-2"
            >
              {short[weekdayIndex(date)]}
            </span>
          ))}
        </div>
        {weeks.map((week) => (
          <div role="row" key={week[0]} className="grid grid-cols-7 gap-1">
            {week.map((date) => {
              if (!date.startsWith(month))
                return <span key={date} role="gridcell" aria-hidden="true" />;
              const info = byDate.get(date);
              const level = info && info.due > 0 ? heatLevel(info.completion_rate) : 0;
              return (
                <span key={date} role="gridcell" aria-selected={date === selectedDay}>
                  <button
                    ref={(element) => {
                      if (element) cellRefs.current.set(date, element);
                    }}
                    type="button"
                    tabIndex={date === focusDate ? 0 : -1}
                    onKeyDown={(event) => onKeyDown(event, date)}
                    onClick={() => onOpen(date)}
                    className={cn(
                      'flex min-h-12 w-full flex-col items-start justify-between rounded-control p-1.5 text-left focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary lg:min-h-24 lg:p-2',
                      heatBg[level],
                      level >= 3 ? 'text-white' : 'text-ink',
                      date === today && 'ring-2 ring-primary',
                      date === selectedDay && 'ring-2 ring-ink',
                    )}
                  >
                    <span className="sr-only">{dayLabel(date)}</span>
                    <span aria-hidden="true" className="text-xs font-semibold tabular-nums">
                      {formatLocalDate(date, locale, { day: 'numeric' })}
                    </span>
                    {info && info.due > 0 ? (
                      <span
                        aria-hidden="true"
                        className="text-2xs font-medium tabular-nums lg:text-xs"
                      >
                        {formatPercent(info.completion_rate ?? 0, locale)}
                      </span>
                    ) : null}
                  </button>
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="flex items-center gap-1 text-2xs text-ink-2">
        {t('legendMin')}
        {heatBg.map((bg) => (
          <span key={bg} className={cn('size-3 rounded-[3px]', bg)} />
        ))}
        {t('legendMax')}
      </div>
    </div>
  );
}
