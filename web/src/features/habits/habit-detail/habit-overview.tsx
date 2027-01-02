import { KpiCard, Stack, StatusPill } from '@mikairo/ui';
import { Archive, CalendarDays, CircleDot, Flag, Flame, ShieldCheck, Target } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { habitFrequencyText } from '@/features/habits/habit-detail/habit-frequency';
import { horizonRate } from '@/features/habits/habit-detail/habit-periods';
import { BestStreakKpi } from '@/features/habits/habit-detail/habit-stats';
import { ownStreak, STREAK_UNIT } from '@/features/habits/habit-detail/habit-streak';
import { useHabitHistory } from '@/features/habits/use-habit-detail';
import type { Habit } from '@/features/habits/use-habits';
import { addDaysLocal } from '@/shared/lib/dates';
import { APPROVAL_PCT } from '@/shared/rules/r3-r4-evaluation';

/** The state of a habit, whether it builds or quits, and when it is due. */
export function HabitState({ habit }: { habit: Habit }) {
  const { t } = useTranslation(['habitDetail', 'categories', 'habitForm']);
  const active = habit.status === 'active';
  return (
    <Stack direction="horizontal" gap={2} wrap>
      <StatusPill icon={active ? CircleDot : Archive} tone={active ? 'info' : 'neutral'}>
        {t(`page.status.${active ? 'active' : 'archived'}`)}
      </StatusPill>
      <StatusPill icon={habit.kind === 'negative' ? ShieldCheck : Target} tone="neutral">
        {t(`categories:habits.kind.${habit.kind}`)}
      </StatusPill>
      <StatusPill icon={CalendarDays} tone="neutral">
        {habitFrequencyText(habit, t)}
      </StatusPill>
    </Stack>
  );
}

/** The longest period, a quarter: one that ends in the horizon may start this long before it. */
const LONGEST = 92;

/** The running streak, the best one and how its horizon goes; each only when it has data. */
export function HabitFigures({ habit }: { habit: Habit }) {
  const { t, i18n } = useTranslation('habitDetail');
  const streak = ownStreak(habit);
  const unit = STREAK_UNIT[habit.frequency];
  const horizon = habit.current_horizon;
  // The API gives the compliance of a horizon once it closes: until then, its results so far.
  const isOpen = horizon?.compliance_pct === null;
  const results = useHabitHistory(
    habit.id,
    horizon ? addDaysLocal(horizon.start_date, -LONGEST) : '',
    horizon?.end_date ?? '',
    isOpen,
  );
  const rate = !horizon
    ? null
    : horizon.compliance_pct === null
      ? horizonRate(results.data ?? [], horizon)
      : horizon.compliance_pct / 100;
  if (!streak && rate === null) return null;
  return (
    <Stack columns={3} gap={3}>
      {streak ? (
        <KpiCard
          icon={Flame}
          iconTone="streak"
          label={t('kpi.current')}
          locale={i18n.language}
          value={streak.current}
          {...(unit
            ? { numberFormat: { style: 'unit', unit, unitDisplay: 'long' } as const }
            : { delta: t('page.bestQuarters', { count: streak.current }) })}
        />
      ) : null}
      {streak ? <BestStreakKpi best={streak.best} frequency={habit.frequency} /> : null}
      {rate === null ? null : (
        <KpiCard
          icon={Flag}
          iconTone="action"
          label={t('page.horizon.rate')}
          locale={i18n.language}
          value={rate}
          numberFormat={{ style: 'percent', maximumFractionDigits: 0 }}
          delta={t(`page.horizon.${isOpen ? 'soFar' : 'needed'}`, { threshold: APPROVAL_PCT })}
        />
      )}
    </Stack>
  );
}
