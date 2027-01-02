import { Heatmap } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { type HabitPeriod, mapDays } from '@/features/habits/habit-detail/habit-periods';
import { type Measured, usePeriodText } from '@/features/habits/habit-detail/use-period-text';
import type { LocalDate } from '@/shared/lib/dates';

/** How each day went, in weeks: dashed when it was not due, is still open or a freeze covers it. */
export function HabitDayMap({
  habit,
  periods,
  from,
  to,
  today,
  weekStartDay,
}: {
  habit: Measured;
  periods: readonly HabitPeriod[];
  from: LocalDate;
  to: LocalDate;
  today: LocalDate;
  /** As the API counts it: 0 for Monday. */
  weekStartDay: number;
}) {
  const { t } = useTranslation('habitDetail');
  const text = usePeriodText(habit, today);
  const days = mapDays(periods, from, to, habit.kind);
  const quit = habit.kind === 'negative';
  return (
    <Heatmap
      size="md"
      label={t('progress.map.title')}
      legend={{
        less: t('page.state.failed'),
        more: t(`page.${quit ? 'stateQuit' : 'state'}.target`),
      }}
      tableHeaders={{ date: t('page.trendPeriod'), value: t('history.byResult') }}
      weekStart={(weekStartDay + 1) % 7}
      days={days.map(({ date, due, level, met }) => ({ date, due, level, met }))}
      describe={({ date }) => {
        const period = days.find((day) => day.date === date)?.period;
        return {
          date: text.name({ start: date, end: date }),
          value: period
            ? [
                text.mark(period).label,
                text.amount(period.total),
                ...(period.frozen ? [t('page.freeze')] : []),
              ].join(' · ')
            : t('progress.map.notDue'),
        };
      }}
    />
  );
}
