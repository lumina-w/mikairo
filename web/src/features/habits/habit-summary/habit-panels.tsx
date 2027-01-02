import { Stack, Text } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { type Charted, HabitChart } from '@/features/habits/habit-detail/habit-chart';
import { HabitDayMap } from '@/features/habits/habit-detail/habit-day-map';
import { figuresOf } from '@/features/habits/habit-detail/habit-periods';
import { HabitRules } from '@/features/habits/habit-detail/habit-rules';
import { BestStreakKpi } from '@/features/habits/habit-detail/habit-stats';
import { ownStreak } from '@/features/habits/habit-detail/habit-streak';
import { PeriodList } from '@/features/habits/habit-detail/period-list';
import { RateKpi } from '@/features/habits/habit-detail/progress-figures';
import { useRecentPeriods } from '@/features/habits/habit-detail/use-habit-periods';
import type { useKnownHabit } from '@/features/habits/habit-summary/use-known-habit';
import type { Habit } from '@/features/habits/use-habits';
import { DetailPanel } from '@/features/today/detail/detail-dialog';
import { addDaysLocal, type LocalDate, weekRuleOf, weekStartDayOn } from '@/shared/lib/dates';

type SummaryHabit = Charted & Pick<Habit, 'id' | 'start_date' | 'status' | 'streaks'>;

/** The periods of the chart: two weeks of a daily habit, or the last eight of any other. */
const CHARTED = { daily: 14, other: 8 } as const;
/** The days of the map of a yes or no habit: four weeks. */
const MAP_DAYS = 28;
/** The rows of a history in a dialog (`web/docs/frontend-architecture.md`, "History"). */
const ROWS = 6;

/** How a habit goes lately: the chart of its page over its last periods, and two figures. */
export function HabitProgressPanel({ habit, today }: { habit: SummaryHabit; today: LocalDate }) {
  const { t } = useTranslation('habitDetail');
  const weekRule = weekRuleOf(useMe().data);
  const { periods, loading, error, refetch } = useRecentPeriods(habit, today);
  const daily = habit.frequency === 'daily';
  const mapped = daily && habit.unit === 'yes_no';
  // An archived habit ends with its last period.
  const to = habit.status === 'archived' ? (periods?.[0]?.end ?? today) : today;
  const since = addDaysLocal(to, 1 - MAP_DAYS);
  const from = since < habit.start_date ? habit.start_date : since;
  const latest = mapped
    ? periods?.filter(({ start }) => start >= from)
    : periods?.slice(0, daily ? CHARTED.daily : CHARTED.other);
  const shown = latest?.reverse();
  const streak = ownStreak(habit);
  return (
    <DetailPanel loading={loading} error={error} onRetry={refetch}>
      {!shown ? null : shown.length === 0 ? (
        <Text tone="muted">{t('progress.noPeriods')}</Text>
      ) : (
        <>
          {mapped ? (
            <HabitDayMap
              habit={habit}
              periods={shown}
              from={from}
              to={to}
              today={today}
              weekStartDay={weekStartDayOn(to, weekRule)}
            />
          ) : (
            <HabitChart habit={habit} periods={shown} today={today} />
          )}
          <Stack direction="horizontal" gap={3}>
            <RateKpi figures={figuresOf(shown, habit.kind)} habit={habit} fill />
            {streak ? <BestStreakKpi best={streak.best} frequency={habit.frequency} fill /> : null}
          </Stack>
        </>
      )}
    </DetailPanel>
  );
}

/** The last periods of a habit, as its History tab lists them; the page has the rest. */
export function HabitHistoryPanel({ habit, today }: { habit: SummaryHabit; today: LocalDate }) {
  const { t } = useTranslation('habitDetail');
  const { periods, loading, error, refetch } = useRecentPeriods(habit, today);
  return (
    <DetailPanel loading={loading} error={error} onRetry={refetch}>
      {periods ? (
        <PeriodList
          habit={habit}
          periods={periods.slice(0, ROWS)}
          today={today}
          empty={t('progress.noPeriods')}
          headingLevel="h3"
        />
      ) : null}
    </DetailPanel>
  );
}

/** What a habit asks for, how often and since when. */
export function HabitRulesPanel({ habit }: { habit: ReturnType<typeof useKnownHabit> }) {
  return (
    <DetailPanel loading={!habit.data && !habit.error} error={habit.error} onRetry={habit.refetch}>
      {habit.data ? <HabitRules habit={habit.data} brief /> : null}
    </DetailPanel>
  );
}
