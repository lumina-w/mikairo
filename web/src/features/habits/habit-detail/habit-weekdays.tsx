import { BarList } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { ChartCard } from '@/features/habits/habit-detail/chart-card';
import type { byWeekday } from '@/features/habits/habit-detail/habit-periods';

/** The days of the week the habit goes best. */
export function HabitWeekdays({ weekdays }: { weekdays: ReturnType<typeof byWeekday> }) {
  const { t, i18n } = useTranslation(['habitDetail', 'common']);
  const names = t('common:weekdays.long', { returnObjects: true }) as string[];
  return (
    <ChartCard
      title={t('progress.weekdays.title')}
      description={t('progress.weekdays.description')}
    >
      <BarList
        label={t('progress.weekdays.title')}
        locale={i18n.language}
        nameHeader={t('progress.weekdays.day')}
        valueHeader={t('kpi.completion')}
        items={weekdays.map(({ weekday, percent }) => ({
          id: String(weekday),
          label: names[weekday] ?? '',
          value: percent,
        }))}
      />
    </ChartCard>
  );
}
