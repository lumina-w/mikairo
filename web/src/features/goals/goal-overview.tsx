import { KpiCard, Stack, StatusPill, VisionCover, type VisionCoverHeadingLevel } from '@mikairo/ui';
import {
  AlarmClock,
  CalendarClock,
  CircleCheck,
  Coins,
  Gauge,
  Hourglass,
  type LucideIcon,
  TriangleAlert,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { STANDING_MARKS } from '@/features/goals/goal-marks';
import type { GoalMoment } from '@/features/goals/goal-moment';
import { isBehind, isRunning, standingOf } from '@/features/goals/goal-standing';
import type { Goal } from '@/features/goals/use-goals';
import { useGoalPeriod } from '@/features/goals/use-goal-period';
import { useGoalPlaces } from '@/features/goals/use-goal-places';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';
import { areaColor } from '@/shared/lib/life-areas';

const shortDate = { day: 'numeric', month: 'short' } as const;

const MOMENT_ICONS: Record<GoalMoment['kind'], LucideIcon> = {
  starts: CalendarClock,
  left: Hourglass,
  today: Hourglass,
  closes: AlarmClock,
};

/** Where a goal stands and its next date, in the words of its card. */
export function GoalState({ goal, today }: { goal: Goal; today: LocalDate }) {
  const { t } = useTranslation('goals');
  const { key } = standingOf(goal, today);
  const moment = useGoalPeriod(today).moment(goal);
  const { icon, tone } = STANDING_MARKS[key];
  return (
    <Stack direction="horizontal" gap={2} wrap>
      <StatusPill icon={icon} tone={tone}>
        {t(`standing.${key}`)}
      </StatusPill>
      {isBehind(goal, today) ? (
        <StatusPill icon={TriangleAlert} tone="warning">
          {t('card.behind')}
        </StatusPill>
      ) : null}
      {moment ? (
        <StatusPill icon={MOMENT_ICONS[moment.kind]} tone={moment.tone}>
          {moment.label}
        </StatusPill>
      ) : null}
    </Stack>
  );
}

/** Why a goal matters and how far it is, in the color of its area. */
export function GoalCover({
  goal,
  today,
  layout,
  headingLevel = 2,
}: {
  goal: Goal;
  today: LocalDate;
  /** `overlay` on its page, `split` in its summary. */
  layout: 'overlay' | 'split';
  headingLevel?: VisionCoverHeadingLevel;
}) {
  const { t } = useTranslation('goals');
  const placesOf = useGoalPlaces();
  const period = useGoalPeriod(today);
  // The page says the period under its title; the summary has no other place for it.
  const detail =
    layout === 'split'
      ? [t(`horizonGoal.${goal.horizon}`), period.name(goal)]
      : placesOf(goal).map(({ label }) => label);
  return (
    <VisionCover
      layout={layout}
      headingLevel={headingLevel}
      areaColor={areaColor[goal.area] ?? 'slate'}
      title={t('detail.why')}
      phrase={goal.why}
      detail={detail.join(' · ')}
      progress={goal.progress_pct}
      progressLabel={t('pace.progress')}
      progressText={[
        t('card.progress', { progress: Math.round(goal.progress_pct) }),
        ...(isRunning(goal, today)
          ? [t('card.expected', { expected: Math.round(goal.expected_pct) })]
          : []),
      ].join(' · ')}
    />
  );
}

/**
 * The three figures of a goal: its pace, its days and its minimums while it is open; its progress,
 * its minimums and its coins once it is closed. None before it starts.
 */
export function GoalFigures({ goal, today }: { goal: Goal; today: LocalDate }) {
  const { t, i18n } = useTranslation('goals');
  const locale = i18n.language;
  const moment = useGoalPeriod(today).moment(goal);
  if (moment?.kind === 'starts') return null;
  const percent = { style: 'percent', maximumFractionDigits: 0 } as const;
  const met = goal.metrics.filter((metric) => metric.reached_minimum).length;
  const closes = moment?.kind === 'closes';
  return (
    <Stack columns={3} gap={3}>
      {isRunning(goal, today) ? (
        <KpiCard
          icon={Gauge}
          label={t('detail.figures.expected')}
          locale={locale}
          numberFormat={percent}
          value={goal.expected_pct / 100}
          delta={t('detail.figures.progress', { progress: Math.round(goal.progress_pct) })}
          deltaTone={
            isBehind(goal, today)
              ? 'risk'
              : goal.progress_pct >= goal.expected_pct
                ? 'improvement'
                : 'neutral'
          }
        />
      ) : (
        <KpiCard
          icon={Gauge}
          label={t('pace.progress')}
          locale={locale}
          numberFormat={percent}
          value={goal.progress_pct / 100}
        />
      )}
      {moment ? (
        <KpiCard
          icon={MOMENT_ICONS[moment.kind]}
          {...(moment.tone === 'success' ? {} : { iconTone: 'warning' as const })}
          label={t(closes ? 'detail.figures.closes' : 'detail.figures.left')}
          locale={locale}
          numberFormat={{ style: 'unit', unit: 'day', unitDisplay: 'long' }}
          value={moment.days}
          delta={t('detail.figures.until', {
            date: formatLocalDate(closes ? goal.closing_ends_on : goal.deadline, locale, shortDate),
          })}
        />
      ) : null}
      <KpiCard
        icon={CircleCheck}
        label={t('detail.figures.minimum')}
        locale={locale}
        value={met}
        delta={t('detail.figures.of', { total: goal.metrics.length })}
        deltaTone={met > 0 && met === goal.metrics.length ? 'improvement' : 'neutral'}
      />
      {goal.coins !== null ? (
        <KpiCard
          variant="coins"
          icon={Coins}
          label={t('detail.coins')}
          locale={locale}
          numberFormat={{ signDisplay: 'exceptZero' }}
          value={goal.coins}
          delta={t(goal.coins >= 0 ? 'detail.coinsWon' : 'detail.coinsLost', {
            count: Math.abs(goal.coins),
          })}
        />
      ) : null}
    </Stack>
  );
}
