import { Text } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { HabitPlanOverview } from '@/features/habits/habit-plan/habit-plan-overview';
import { useBacklog } from '@/features/habits/habit-plan/use-backlog';
import { DetailPanel } from '@/features/today/detail/detail-dialog';
import { useOnline } from '@/shared/hooks/use-online';

/** How many steps of a plan a detail lists at a time (owner, 30-12-2026). */
const PLAN_ITEMS = 5;

/** The plan of a calendar habit in a detail of Today: its next steps by stage, or how to start one. */
export function HabitPlanPanel({
  habit,
  onLeave,
}: {
  habit: { id: string; title: string };
  onLeave: () => void;
}) {
  const { t } = useTranslation('today');
  const online = useOnline();
  const { data, isPending, error, refetch } = useBacklog(habit.id, online);
  return (
    <DetailPanel loading={isPending} error={online ? error : null} onRetry={() => void refetch()}>
      {data?.items.length ? (
        <HabitPlanOverview habit={habit} online={online} pageSize={PLAN_ITEMS} onLeave={onLeave} />
      ) : data ? (
        <Text tone="muted">{t('detail.planEmpty', { habit: habit.title })}</Text>
      ) : null}
    </DetailPanel>
  );
}
