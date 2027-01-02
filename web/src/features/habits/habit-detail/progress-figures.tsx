import { KpiCard, Stack } from '@mikairo/ui';
import { CalendarCheck, Sigma, Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { PeriodFigures } from '@/features/habits/habit-detail/habit-periods';
import { type Measured, usePeriodText } from '@/features/habits/habit-detail/use-period-text';
import type { StatsPeriod } from '@/features/habits/use-habit-detail';
import type { Habit } from '@/features/habits/use-habits';
import { moneyFactor } from '@/features/onboarding/first-habit';
import type { LocalDate } from '@/shared/lib/dates';

/** How the compliance moved against the range before. */
export interface PeriodChange {
  points: number;
  size: StatsPeriod;
  /** The range has not ended, so it is compared with the same days of the one before. */
  partial: boolean;
}

/** The share of the periods met; nothing while none counts. */
export function RateKpi({
  figures,
  habit,
  change,
  fill = false,
}: {
  figures: PeriodFigures;
  habit: Pick<Habit, 'frequency'>;
  change?: PeriodChange | undefined;
  fill?: boolean;
}) {
  const { t, i18n } = useTranslation('habitDetail');
  if (figures.rate === null) return null;
  const met = t(`page.metIn.${habit.frequency}`, { met: figures.met, count: figures.due });
  const moved =
    change &&
    t(`progress.change.${change.points > 0 ? 'up' : change.points < 0 ? 'down' : 'same'}`, {
      count: Math.abs(change.points),
      period: t(`progress.change.${change.partial ? 'sameDays' : 'before'}.${change.size}`),
    });
  return (
    <KpiCard
      fill={fill}
      icon={CalendarCheck}
      iconTone="action"
      label={t('kpi.completion')}
      locale={i18n.language}
      value={figures.rate}
      numberFormat={{ style: 'percent', maximumFractionDigits: 0 }}
      delta={moved ? `${met} · ${moved}` : met}
      deltaTone={!change?.points ? 'neutral' : change.points > 0 ? 'improvement' : 'risk'}
    />
  );
}

/** The compliance, the total with its average and the periods at the target or the ideal. */
export function ProgressFigures({
  habit,
  figures,
  change,
  today,
}: {
  habit: Measured & Pick<Habit, 'frequency'>;
  figures: PeriodFigures;
  change?: PeriodChange | undefined;
  today: LocalDate;
}) {
  const { t, i18n } = useTranslation(['habitDetail', 'onboarding']);
  const text = usePeriodText(habit, today);
  const quit = habit.kind === 'negative';
  const yesNo = habit.unit === 'yes_no';
  const money = habit.unit === 'money' ? (habit.currency ?? 'cop') : undefined;
  const unit = money
    ? money.toUpperCase()
    : t(`onboarding:firstHabit.units.${habit.unit}.short`, { count: 2 });
  // Money is stored in its smallest unit, which has no decimals.
  const average = money ? Math.round(figures.average) : Math.round(figures.average * 10) / 10;
  return (
    <Stack columns={3} gap={3}>
      <RateKpi figures={figures} habit={habit} change={change} />
      <KpiCard
        icon={Sigma}
        locale={i18n.language}
        label={
          yesNo
            ? t(`progress.total.${quit ? 'relapses' : 'times'}`)
            : t('progress.total.amount', { unit })
        }
        value={figures.total / (money ? moneyFactor('money', money) : 1)}
        {...(yesNo
          ? {}
          : {
              delta: t(`progress.average.${habit.frequency}`, { amount: text.amount(average) }),
            })}
      />
      {/* A yes or no is met or not: its target would repeat the compliance. */}
      {yesNo || figures.due === 0 ? null : (
        <KpiCard
          icon={Trophy}
          iconTone="reward"
          locale={i18n.language}
          label={t(`progress.${quit ? 'atIdeal' : 'atTarget'}`)}
          value={figures.atTarget}
          delta={t(`progress.of.${habit.frequency}`, { count: figures.due })}
        />
      )}
    </Stack>
  );
}
