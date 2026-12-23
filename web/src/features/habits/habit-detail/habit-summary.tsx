import {
  Banner,
  Button,
  HorizonCard,
  KpiCard,
  ListRow,
  ListSection,
  PeriodNavigator,
  type PeriodNavigatorCurrentProps,
  SegmentedControl,
  SkeletonRegion,
  Skeleton,
  Stack,
  StreakFlame,
  TrendLine,
} from '@mikairo/ui';
import { Archive, CalendarCheck, Sigma, Trophy } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { busy } from '@/features/auth/field-copy';
import { describeError } from '@/shared/api/describe-error';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { rowStreak } from '@/features/habits/habit-list/habit-groups';
import { useHabitStats } from '@/features/habits/use-habit-detail';
import { type Habit, useArchiveHabit } from '@/features/habits/use-habits';
import { addDaysLocal, compareLocalDates, formatLocalDate } from '@/shared/lib/dates';

const PERIODS = ['week', 'month', 'quarter'] as const;
type Period = (typeof PERIODS)[number];
/** A month and a quarter horizon pass with 90 % of their due occurrences (ADR 0019, section 4). */
const APPROVAL_THRESHOLD = 90;

const shortDate = { day: 'numeric', month: 'short' } as const;
const longDate = { day: 'numeric', month: 'long', year: 'numeric' } as const;

/** The Summary tab of the habit detail (flow 07): rules, horizon, streak and stats by period. */
export function HabitSummary({
  habit,
  today,
  onError,
}: {
  habit: Habit;
  today: string;
  onError: (message: string) => void;
}) {
  const { t, i18n } = useTranslation(['habitDetail', 'habitForm']);
  const locale = i18n.language;
  const [period, setPeriod] = useState<Period>('week');
  const [anchor, setAnchor] = useState<string | undefined>(undefined);
  const stats = useHabitStats(habit.id, period, anchor);
  const archive = useArchiveHabit();
  const amount = (value: number, unit = habit.unit) =>
    amountText(value, unit, habit.currency, t, locale);
  const quit = habit.kind === 'negative';
  const streak = rowStreak(habit);
  const pending = habit.scheduled_config;
  const horizon = habit.current_horizon;
  const range = (from: string, to: string) =>
    t('page.range', {
      start: formatLocalDate(from, locale, shortDate),
      end: formatLocalDate(to, locale, shortDate),
    });
  const frequency = (config: { frequency: Habit['frequency']; times_per_period: number | null }) =>
    [
      t(`habitForm:create.frequency.${config.frequency}`),
      config.times_per_period
        ? t('habitForm:create.frequency.timesValue', { count: config.times_per_period })
        : null,
    ]
      .filter(Boolean)
      .join(' · ');

  const current: PeriodNavigatorCurrentProps = anchor
    ? { currentLabel: t('page.periods.current'), onCurrent: () => setAnchor(undefined) }
    : {};
  const data = stats.data;
  const last = data?.range_end ?? today;

  return (
    <Stack gap={6}>
      {pending ? (
        <Banner
          tone="info"
          title={t('page.pending.title', {
            date: formatLocalDate(pending.effective_from, locale, longDate),
          })}
          dismissLabel={t('page.dismiss')}
          action={null}
        >
          {t('page.pending.body', {
            minimum: amount(pending.minimum),
            target: amount(pending.target),
            frequency: frequency(pending),
          })}
        </Banner>
      ) : null}
      {habit.calendar_link_broken ? (
        <Banner
          tone="warning"
          title={t('page.brokenTitle')}
          dismissLabel={t('page.dismiss')}
          action={null}
        >
          {t('link.broken')}
        </Banner>
      ) : null}

      <StreakFlame
        count={streak?.count ?? 0}
        unit={streak?.unit ?? 'days'}
        label={t('kpi.current')}
        locale={locale}
      />

      {horizon ? (
        <HorizonCard
          headingLevel={2}
          title={t('page.horizon.title')}
          dates={range(horizon.start_date, horizon.end_date)}
          result={horizon.result}
          resultLabel={t(`page.horizon.result.${horizon.result}`)}
          {...(horizon.compliance_pct === null
            ? {}
            : {
                compliance: {
                  value: horizon.compliance_pct,
                  threshold: APPROVAL_THRESHOLD,
                  text: t('page.horizon.compliance', {
                    value: Math.round(horizon.compliance_pct),
                    threshold: APPROVAL_THRESHOLD,
                  }),
                },
              })}
          {...(horizon.archive_offered_at && habit.status === 'active'
            ? {
                offer: (
                  <Button
                    type="button"
                    variant="secondary"
                    icon={Archive}
                    {...busy(archive.isPending, t('page.archiveDialog.saving'))}
                    onClick={() =>
                      archive.mutate(
                        { id: habit.id, archive: true },
                        { onError: (error) => onError(describeError(error)) },
                      )
                    }
                  >
                    {t('page.horizon.offer')}
                  </Button>
                ),
              }
            : {})}
        />
      ) : null}

      <ListSection title={t('page.rules')}>
        <ListRow
          as="li"
          divider
          title={quit ? t('habitForm:create.measure.limit') : t('habitForm:create.measure.minimum')}
          value={amount(habit.minimum)}
        />
        <ListRow
          as="li"
          divider
          title={t('habitForm:create.measure.target')}
          value={amount(habit.target)}
        />
        <ListRow
          as="li"
          divider
          title={t('habitForm:create.frequency.label')}
          value={frequency(habit)}
        />
        {habit.extra_unit ? (
          <ListRow
            as="li"
            divider
            title={t('habitForm:create.measure.extraUnit')}
            value={t(`onboarding:firstHabit.units.${habit.extra_unit}.name`)}
          />
        ) : null}
        <ListRow
          as="li"
          divider
          title={t('page.link')}
          value={
            habit.link_type === 'calendar'
              ? (habit.calendar_series_detail?.title ?? t('page.calendarLink'))
              : t('link.free')
          }
        />
        <ListRow
          as="li"
          title={t('page.started')}
          value={formatLocalDate(habit.start_date, locale, longDate)}
        />
      </ListSection>

      <Stack gap={4}>
        <SegmentedControl
          aria-label={t('page.periods.name')}
          value={period}
          onValueChange={(value) => {
            setPeriod(PERIODS.find((item) => item === value) ?? 'week');
            setAnchor(undefined);
          }}
          options={[
            { value: 'week', label: t('page.periods.week') },
            { value: 'month', label: t('page.periods.month') },
            { value: 'quarter', label: t('page.periods.quarter') },
          ]}
        />
        <PeriodNavigator
          aria-label={t('page.periods.navigator')}
          label={data ? range(data.range_start, data.range_end) : t('page.loading')}
          previousLabel={t(`page.periods.previous.${period}`)}
          nextLabel={t(`page.periods.next.${period}`)}
          {...(compareLocalDates(last, today) >= 0
            ? { nextDisabledReason: t('page.periods.noFuture') }
            : {})}
          onPrevious={() => setAnchor(addDaysLocal(data?.range_start ?? today, -1))}
          onNext={() => setAnchor(addDaysLocal(last, 1))}
          {...current}
        />
        {data ? (
          <>
            <Stack direction="horizontal" gap={3} wrap>
              <KpiCard
                icon={CalendarCheck}
                iconTone="action"
                label={t('kpi.completion')}
                locale={locale}
                value={data.compliance_rate ?? 0}
                numberFormat={{ style: 'percent', maximumFractionDigits: 0 }}
                delta={t('page.met', { met: data.periods_met, due: data.periods_due })}
              />
              <KpiCard
                icon={Trophy}
                iconTone="reward"
                label={t('kpi.best')}
                locale={locale}
                value={data.best_streak}
              />
              <KpiCard
                icon={Sigma}
                label={t('page.total')}
                locale={locale}
                value={data.total_value}
                delta={amount(data.total_value)}
              />
            </Stack>
            <TrendLine
              label={t('page.trend')}
              tableHeaders={{ period: t('page.trendPeriod'), value: t('page.trendValue') }}
              labelEvery={Math.max(1, Math.ceil(data.series.length / 8))}
              points={data.series.map((point) => ({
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
          </>
        ) : (
          <SkeletonRegion label={t('page.loading')}>
            <Skeleton />
          </SkeletonRegion>
        )}
      </Stack>
    </Stack>
  );
}
