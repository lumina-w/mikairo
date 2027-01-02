import { PeriodNavigator, Stack, TabsActions, Text } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { periodEndOf, periodStartOf } from '@/features/goals/goal-periods';
import { HabitCharts } from '@/features/habits/habit-detail/habit-charts';
import {
  changeInPoints,
  figuresOf,
  periodOfPoint,
  quarterOf,
} from '@/features/habits/habit-detail/habit-periods';
import {
  type PeriodChange,
  ProgressFigures,
} from '@/features/habits/habit-detail/progress-figures';
import { useEveryPeriod } from '@/features/habits/habit-detail/use-habit-periods';
import { useStatsPeriod } from '@/features/habits/habit-detail/use-stats-period';
import { useHabitStats } from '@/features/habits/use-habit-detail';
import type { Habit } from '@/features/habits/use-habits';
import { DetailPanel } from '@/features/today/detail/detail-dialog';
import {
  addDaysLocal,
  formatLocalDate,
  type LocalDate,
  todayIn,
  weekInfo,
  weekRangeParts,
  weekRuleOf,
  weekStartDayOn,
} from '@/shared/lib/dates';
import { capitalizeFirst } from '@/shared/lib/format';

const HORIZON = { week: 'weekly', month: 'monthly', quarter: 'quarterly' } as const;

/** The periods a habit of a month or a quarter shows: a quarter has three of them at most. */
const LATEST = 12;

/** The Progress tab of the habit detail (flow 07): its figures and its charts over time. */
export function HabitProgress({ habit, today }: { habit: Habit; today: LocalDate }) {
  return habit.frequency === 'monthly' || habit.frequency === 'quarterly' ? (
    <LatestProgress habit={habit} today={today} />
  ) : (
    // A new key: the periods to choose from change with the frequency.
    <RangeProgress key={habit.frequency} habit={habit} today={today} />
  );
}

/** A week, a month or a quarter of a habit, with the arrows to the others. */
function RangeProgress({ habit, today }: { habit: Habit; today: LocalDate }) {
  const { t, i18n } = useTranslation(['habitDetail', 'common']);
  const locale = i18n.language;
  const me = useMe();
  const weekRule = weekRuleOf(me.data);
  const daily = habit.frequency === 'daily';
  const [chosen, setChosen] = useState<LocalDate>();
  const { period, button, chips } = useStatsPeriod({
    // A week holds one period of a weekly habit, which is no trend.
    options: daily ? ['week', 'month', 'quarter'] : ['month', 'quarter'],
    usual: daily ? 'month' : 'quarter',
    onChange: () => setChosen(undefined),
  });

  // An archived habit has nothing after the day it was archived.
  const archivedAt = habit.status === 'archived' ? habit.archived_at : null;
  const lastDay = archivedAt ? todayIn(me.data?.timezone ?? 'UTC', new Date(archivedAt)) : today;
  const latest = periodStartOf(HORIZON[period], lastDay, weekRule);
  const start = chosen ?? latest;
  const end = periodEndOf(HORIZON[period], start, weekRule);
  const isFirst = start <= habit.start_date;
  const isLatest = start >= latest;
  const isRunning = start <= today && today <= end;
  const stats = useHabitStats(habit.id, period, isRunning ? undefined : start);
  const previous = useHabitStats(habit.id, period, addDaysLocal(start, -1), !isFirst);

  const names = {
    week: () => ({
      label: t('common:header.week', { number: weekInfo(start, weekRule).number }),
      description: t('common:header.weekRange', weekRangeParts(start, end, locale)),
    }),
    month: () => ({
      label: capitalizeFirst(
        formatLocalDate(start, locale, { month: 'long', year: 'numeric' }),
        locale,
      ),
    }),
    quarter: () => ({
      label: t('page.quarterName', { quarter: quarterOf(start), year: start.slice(0, 4) }),
    }),
  };

  const periods = stats.data?.series.map(periodOfPoint) ?? [];
  const points =
    previous.data && !isFirst
      ? changeInPoints(
          { start, end, periods },
          { start: previous.data.range_start, periods: previous.data.series.map(periodOfPoint) },
          habit.kind,
          lastDay,
        )
      : null;
  const change: PeriodChange | undefined =
    points === null ? undefined : { points, size: period, partial: end >= lastDay };

  return (
    <Stack gap={4}>
      <TabsActions end={button}>
        <PeriodNavigator
          aria-label={t('page.periods.navigator')}
          {...names[period]()}
          previousLabel={t(`page.periods.previous.${period}`)}
          nextLabel={t(`page.periods.next.${period}`)}
          onPrevious={() =>
            setChosen(periodStartOf(HORIZON[period], addDaysLocal(start, -1), weekRule))
          }
          onNext={() => setChosen(addDaysLocal(end, 1))}
          {...(isFirst ? { previousDisabledReason: t('page.periods.noPast') } : {})}
          {...(isLatest
            ? { nextDisabledReason: t(`page.periods.${archivedAt ? 'noLater' : 'noFuture'}`) }
            : {
                currentLabel: t(`page.periods.${archivedAt ? 'latest' : 'current'}`),
                onCurrent: () => setChosen(undefined),
              })}
        />
      </TabsActions>
      {chips}
      <DetailPanel
        loading={stats.isPending}
        error={stats.data ? null : stats.error}
        onRetry={() => void stats.refetch()}
      >
        {!stats.data ? null : periods.length === 0 ? (
          <Text tone="muted">{t('progress.empty')}</Text>
        ) : (
          <Stack gap={4}>
            <ProgressFigures
              habit={habit}
              figures={figuresOf(periods, habit.kind)}
              change={change}
              today={today}
            />
            <HabitCharts
              habit={habit}
              periods={periods}
              today={today}
              {...(daily
                ? {
                    days: {
                      from: start < habit.start_date ? habit.start_date : start,
                      to: end < lastDay ? end : lastDay,
                      weekStartDay: weekStartDayOn(start, weekRule),
                      weekdays: period !== 'week',
                    },
                  }
                : {})}
            />
          </Stack>
        )}
      </DetailPanel>
    </Stack>
  );
}

/** The last periods of a habit of a month or a quarter, all in one view. */
function LatestProgress({ habit, today }: { habit: Habit; today: LocalDate }) {
  const { t } = useTranslation('habitDetail');
  const { periods, loading, error, refetch } = useEveryPeriod(habit, today);
  const shown = periods?.slice(0, LATEST).reverse();
  return (
    <DetailPanel loading={loading} error={error} onRetry={refetch}>
      {!shown ? null : shown.length === 0 ? (
        <Text tone="muted">{t('progress.noPeriods')}</Text>
      ) : (
        <Stack gap={4}>
          <ProgressFigures habit={habit} figures={figuresOf(shown, habit.kind)} today={today} />
          <HabitCharts habit={habit} periods={shown} today={today} />
        </Stack>
      )}
    </DetailPanel>
  );
}
