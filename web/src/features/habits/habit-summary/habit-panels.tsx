import { Stack, Text } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { HabitLogs, HabitResults } from '@/features/habits/habit-detail/habit-history-lists';
import { HabitRules } from '@/features/habits/habit-detail/habit-rules';
import {
  BestStreakKpi,
  CompletionKpi,
  HabitTrend,
} from '@/features/habits/habit-detail/habit-stats';
import type { Habit } from '@/features/habits/use-habits';
import { DetailPanel } from '@/features/today/detail/detail-dialog';
import type { useHabitWeek } from '@/features/today/detail/use-habit-week';

type HabitWeek = ReturnType<typeof useHabitWeek>;
type HabitFigures = Pick<Habit, 'currency' | 'extra_unit' | 'frequency' | 'kind' | 'unit'>;

/** The week of a habit, its share of periods met and its best streak. */
export function HabitProgressPanel({
  habit,
  minimum,
  week: { stats, history },
}: {
  habit: HabitFigures;
  /** The rule to draw over the points, only when it is on their scale: one per day. */
  minimum: number | undefined;
  week: HabitWeek;
}) {
  const { t } = useTranslation(['today', 'habitForm']);
  const guides =
    minimum && habit.unit !== 'yes_no'
      ? [
          {
            label: t(`habitForm:create.measure.${habit.kind === 'negative' ? 'limit' : 'minimum'}`),
            value: minimum,
          },
        ]
      : [];
  return (
    <DetailPanel loading={!stats.data && !stats.error} error={stats.error} onRetry={stats.refetch}>
      {stats.data ? (
        <>
          {stats.data.series.some((point) => point.total_value > 0) ? (
            <HabitTrend habit={habit} stats={stats.data} guides={guides} />
          ) : (
            <Text tone="muted">
              {t(history.hasLogs ? 'detail.weekAtZero' : 'detail.weekEmpty')}
            </Text>
          )}
          <Stack direction="horizontal" gap={3}>
            <CompletionKpi stats={stats.data} frequency={habit.frequency} fill />
            <BestStreakKpi best={stats.data.best_streak} frequency={habit.frequency} fill />
          </Stack>
        </>
      ) : null}
    </DetailPanel>
  );
}

/** Whether the last days of a habit have nothing to list, so its tab is left out. */
export const isHistoryEmpty = ({ history }: HabitWeek) =>
  !history.loading && !history.error && !history.results?.length && !history.logs?.length;

/** The last results and logs of a habit. */
export function HabitHistoryPanel({
  habit,
  week: { history },
}: {
  habit: Parameters<typeof HabitResults>[0]['habit'];
  week: HabitWeek;
}) {
  return (
    <DetailPanel loading={history.loading} error={history.error} onRetry={history.refetch}>
      {history.results?.length ? (
        <HabitResults habit={habit} results={history.results} headingLevel="h3" />
      ) : null}
      {history.logs?.length ? (
        <HabitLogs habit={habit} logs={history.logs} headingLevel="h3" />
      ) : null}
    </DetailPanel>
  );
}

/** What a habit asks for, how often and since when. */
export function HabitRulesPanel({ week: { habit } }: { week: HabitWeek }) {
  return (
    <DetailPanel loading={!habit.data && !habit.error} error={habit.error} onRetry={habit.refetch}>
      {habit.data ? <HabitRules habit={habit.data} brief /> : null}
    </DetailPanel>
  );
}
