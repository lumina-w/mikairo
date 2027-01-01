import { Skeleton, SkeletonRegion } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { closedResults } from '@/features/habits/habit-detail/closed-results';
import { HabitLogs, HabitResults } from '@/features/habits/habit-detail/habit-history-lists';
import { useHabitHistory, useHabitLogs } from '@/features/habits/use-habit-detail';
import type { Habit } from '@/features/habits/use-habits';
import { addDaysLocal } from '@/shared/lib/dates';

const HISTORY_DAYS = 90;
const LOG_DAYS = 30;

/**
 * The History tab of the habit detail (flow 07): closed results, then the latest logs. A closed
 * day can no longer be protected: a freeze covers only today, from the Shop (flow 19).
 */
export function HabitHistory({ habit, today }: { habit: Habit; today: string }) {
  const { t } = useTranslation('habitDetail');
  const history = useHabitHistory(habit.id, addDaysLocal(today, -HISTORY_DAYS), today);
  const logs = useHabitLogs(habit.id, addDaysLocal(today, -LOG_DAYS), today);
  const results = closedResults(history.data ?? []);
  const entries = (logs.data ?? []).filter((log) => !log.is_deleted);
  const loading = (
    <SkeletonRegion label={t('page.loading')}>
      <Skeleton />
    </SkeletonRegion>
  );

  return (
    <>
      {history.isPending ? loading : <HabitResults habit={habit} results={results} full />}
      {logs.isPending ? loading : <HabitLogs habit={habit} logs={entries} full />}
    </>
  );
}
