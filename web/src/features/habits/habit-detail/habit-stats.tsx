import { KpiCard, TrendLine, type TrendLineGuide } from '@mikairo/ui';
import { CalendarCheck, Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import type { HabitStats } from '@/features/habits/use-habit-detail';
import type { Habit } from '@/features/habits/use-habits';
import { formatLocalDate } from '@/shared/lib/dates';

const shortDate = { day: 'numeric', month: 'short' } as const;

/** The share of the periods of the range that were met. */
export function CompletionKpi({ stats, fill = false }: { stats: HabitStats; fill?: boolean }) {
  const { t, i18n } = useTranslation('habitDetail');
  return (
    <KpiCard
      fill={fill}
      icon={CalendarCheck}
      iconTone="action"
      label={t('kpi.completion')}
      locale={i18n.language}
      value={stats.compliance_rate ?? 0}
      numberFormat={{ style: 'percent', maximumFractionDigits: 0 }}
      delta={t('page.met', { met: stats.periods_met, due: stats.periods_due })}
    />
  );
}

/** The longest streak the habit has had. */
export function BestStreakKpi({ best, fill = false }: { best: number; fill?: boolean }) {
  const { t, i18n } = useTranslation('habitDetail');
  return (
    <KpiCard
      fill={fill}
      icon={Trophy}
      iconTone="reward"
      label={t('kpi.best')}
      locale={i18n.language}
      value={best}
    />
  );
}

/** What was logged in each period of the range, the open one dashed. */
export function HabitTrend({
  habit,
  stats,
  guides,
}: {
  habit: Pick<Habit, 'currency' | 'extra_unit' | 'unit'>;
  stats: HabitStats;
  guides?: TrendLineGuide[];
}) {
  const { t, i18n } = useTranslation(['habitDetail', 'onboarding']);
  const locale = i18n.language;
  const amount = (value: number, unit = habit.unit) =>
    amountText(value, unit, habit.currency, t, locale);
  return (
    <TrendLine
      label={t('page.trend')}
      tableHeaders={{ period: t('page.trendPeriod'), value: t('page.trendValue') }}
      labelEvery={Math.max(1, Math.ceil(stats.series.length / 8))}
      {...(guides ? { guides } : {})}
      points={stats.series.map((point) => ({
        label: formatLocalDate(point.period_start, locale, shortDate),
        value: point.total_value,
        open: point.is_open,
        text: [
          amount(point.total_value),
          point.extra_value !== null && habit.extra_unit
            ? amount(point.extra_value, habit.extra_unit)
            : null,
        ]
          .filter(Boolean)
          .join(' · '),
      }))}
    />
  );
}
