import { KpiCard, TrendLine, type TrendLineGuide } from '@mikairo/ui';
import { CalendarCheck, Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import type { HabitStats } from '@/features/habits/use-habit-detail';
import { type Habit, useHabit } from '@/features/habits/use-habits';
import { formatLocalDate } from '@/shared/lib/dates';

const shortDate = { day: 'numeric', month: 'short' } as const;

type Frequency = Habit['frequency'];

/**
 * What the streak of each frequency is counted in: a biweekly period adds two weeks (R9). `Intl`
 * has no quarter.
 */
const STREAK_UNIT: Record<Frequency, 'day' | 'week' | 'month' | null> = {
  daily: 'day',
  weekly: 'week',
  biweekly: 'week',
  monthly: 'month',
  quarterly: null,
};

/** The share of the periods of the range that were met, in the period of the habit. */
export function CompletionKpi({
  stats,
  frequency,
  fill = false,
}: {
  stats: HabitStats;
  /** Left out, it is the one of the habit of `stats`. */
  frequency?: Frequency | undefined;
  fill?: boolean;
}) {
  const { t, i18n } = useTranslation('habitDetail');
  const habit = useHabit(frequency ? undefined : stats.habit);
  const unit = frequency ?? habit.data?.frequency;
  return (
    <KpiCard
      fill={fill}
      icon={CalendarCheck}
      iconTone="action"
      label={t('kpi.completion')}
      locale={i18n.language}
      value={stats.compliance_rate ?? 0}
      numberFormat={{ style: 'percent', maximumFractionDigits: 0 }}
      delta={
        unit
          ? t(`page.metIn.${unit}`, { met: stats.periods_met, count: stats.periods_due })
          : t('page.met', { met: stats.periods_met, due: stats.periods_due })
      }
    />
  );
}

/** The longest streak the habit has had, in the unit its frequency counts. */
export function BestStreakKpi({
  best,
  frequency,
  fill = false,
}: {
  best: number;
  /** Left out, the figure has no unit. */
  frequency?: Frequency | undefined;
  fill?: boolean;
}) {
  const { t, i18n } = useTranslation('habitDetail');
  const unit = frequency && STREAK_UNIT[frequency];
  return (
    <KpiCard
      fill={fill}
      icon={Trophy}
      iconTone="reward"
      label={t('kpi.best')}
      locale={i18n.language}
      value={best}
      {...(unit ? { numberFormat: { style: 'unit', unit, unitDisplay: 'long' } } : {})}
      {...(frequency === 'quarterly' ? { delta: t('page.bestQuarters', { count: best }) } : {})}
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
