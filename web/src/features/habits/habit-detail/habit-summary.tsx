import {
  Banner,
  Button,
  HorizonCard,
  KpiCard,
  PeriodNavigator,
  type PeriodNavigatorCurrentProps,
  SegmentedControl,
  SkeletonRegion,
  Skeleton,
  Stack,
  StreakFlame,
} from '@mikairo/ui';
import { Archive, Sigma } from 'lucide-react';
import { useState } from 'react';
import { BrokenLinkNotice } from '@/features/integrations/broken-link-notice';
import { useTranslation } from 'react-i18next';
import { busy } from '@/features/auth/field-copy';
import { describeError } from '@/shared/api/describe-error';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { habitFrequencyText } from '@/features/habits/habit-detail/habit-frequency';
import { HabitRules } from '@/features/habits/habit-detail/habit-rules';
import {
  BestStreakKpi,
  CompletionKpi,
  HabitTrend,
} from '@/features/habits/habit-detail/habit-stats';
import { rowStreak } from '@/features/habits/habit-list/habit-groups';
import { useHabitStats } from '@/features/habits/use-habit-detail';
import { type Habit, useArchiveHabit } from '@/features/habits/use-habits';
import { APPROVAL_PCT } from '@/shared/rules/r3-r4-evaluation';
import { addDaysLocal, compareLocalDates, formatLocalDate } from '@/shared/lib/dates';

const PERIODS = ['week', 'month', 'quarter'] as const;
type Period = (typeof PERIODS)[number];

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
  const amount = (value: number) => amountText(value, habit.unit, habit.currency, t, locale);
  const streak = rowStreak(habit);
  const pending = habit.scheduled_config;
  const horizon = habit.current_horizon;
  const range = (from: string, to: string) =>
    t('page.range', {
      start: formatLocalDate(from, locale, shortDate),
      end: formatLocalDate(to, locale, shortDate),
    });
  const frequency = (config: Parameters<typeof habitFrequencyText>[0]) =>
    habitFrequencyText(config, t);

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
          {t(habit.kind === 'negative' ? 'page.pending.bodyQuit' : 'page.pending.body', {
            minimum: amount(pending.minimum),
            target: amount(pending.target),
            frequency: frequency(pending),
          })}
        </Banner>
      ) : null}
      {habit.calendar_link_broken && habit.status === 'active' ? (
        <BrokenLinkNotice habitId={habit.id} habitTitle={habit.title} />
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
                  threshold: APPROVAL_PCT,
                  text: t('page.horizon.compliance', {
                    value: Math.round(horizon.compliance_pct),
                    threshold: APPROVAL_PCT,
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

      <HabitRules habit={habit} />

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
              <CompletionKpi stats={data} frequency={habit.frequency} />
              <BestStreakKpi best={data.best_streak} frequency={habit.frequency} />
              <KpiCard
                icon={Sigma}
                label={t('page.total')}
                locale={locale}
                value={data.total_value}
                delta={amount(data.total_value)}
              />
            </Stack>
            <HabitTrend habit={habit} stats={data} />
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
