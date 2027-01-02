import { Stack } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { ChartCard } from '@/features/habits/habit-detail/chart-card';
import { type Charted, HabitChart } from '@/features/habits/habit-detail/habit-chart';
import { HabitDayMap } from '@/features/habits/habit-detail/habit-day-map';
import { byWeekday, type HabitPeriod } from '@/features/habits/habit-detail/habit-periods';
import { HabitWeekdays } from '@/features/habits/habit-detail/habit-weekdays';
import type { LocalDate } from '@/shared/lib/dates';

/** The days of the map of a daily habit. */
interface MapSpan {
  from: LocalDate;
  to: LocalDate;
  /** As the API counts it: 0 for Monday. */
  weekStartDay: number;
  /** A week has one of each day, which says nothing about a day of the week. */
  weekdays: boolean;
}

/** The charts of some periods: what was logged and, for a daily habit, its days and weekdays. */
export function HabitCharts({
  habit,
  periods,
  days,
  today,
}: {
  habit: Charted;
  /** The oldest first. */
  periods: readonly HabitPeriod[];
  /** Only for a daily habit. */
  days?: MapSpan;
  today: LocalDate;
}) {
  const { t } = useTranslation('habitDetail');
  const weekdays = days?.weekdays ? byWeekday(periods, days.weekStartDay) : [];
  const rule = habit.kind === 'negative' ? 'quit' : 'build';
  return (
    <Stack gap={4}>
      {days && habit.unit === 'yes_no' ? null : (
        <ChartCard
          title={t('progress.chart.title')}
          description={t(`progress.chart.${days ? rule : habit.frequency}`)}
        >
          <HabitChart habit={habit} periods={periods} today={today} />
        </ChartCard>
      )}
      {days ? (
        <Stack gap={4} {...(weekdays.length > 0 ? { columns: 2 } : {})}>
          <ChartCard title={t('progress.map.title')} description={t('progress.map.description')}>
            <HabitDayMap
              habit={habit}
              periods={periods}
              from={days.from}
              to={days.to}
              today={today}
              weekStartDay={days.weekStartDay}
            />
          </ChartCard>
          {weekdays.length > 0 ? <HabitWeekdays weekdays={weekdays} /> : null}
        </Stack>
      ) : null}
    </Stack>
  );
}
