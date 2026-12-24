import {
  BacklogItemRow,
  BacklogSummaryRow,
  MetricRow,
  Stack,
  StageHeading,
  Text,
} from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router';
import { useMetricRowProps } from '@/features/goals/goal-metric-format';
import type { Goal } from '@/features/goals/use-goals';
import { itemsOf, stagesOf } from '@/features/habits/habit-plan/backlog-order';
import { useBacklog } from '@/features/habits/habit-plan/use-backlog';
import { db } from '@/shared/offline/db';

function HabitBacklog({
  habit,
  online,
}: {
  habit: { id: string; title: string };
  online: boolean;
}) {
  const { t, i18n } = useTranslation('goals');
  const backlog = useBacklog(habit.id, online);
  const data = backlog.data;
  // Items carried from one session's plan to the next (flow 16, step 8).
  const moved =
    useLiveQuery(async () => {
      const sessions = await db.focus_sessions.where('habit').equals(habit.id).primaryKeys();
      const rows = await db.session_plan_items.where('session').anyOf(sessions).toArray();
      return rows.filter((row) => row.moved && !row.is_deleted).length;
    }, [habit.id]) ?? 0;
  if (!data) return null;
  const done = data.items.filter((item) => item.done_at).length;
  const pending = data.items.length - done;
  const groups = [
    { id: null, title: null },
    ...stagesOf(data).map((stage) => ({ id: stage.id, title: stage.title })),
  ]
    .map((group) => ({
      ...group,
      items: itemsOf(data, group.id).filter((item) => !item.done_at),
    }))
    .filter((group) => group.items.length);
  return (
    <Stack as="li" gap={2}>
      <BacklogSummaryRow
        title={habit.title}
        locale={i18n.language}
        done={done}
        pending={pending}
        doneLabel={(n) => t('detail.backlog.done', { count: done, n })}
        pendingLabel={(n) => t('detail.backlog.pending', { count: pending, n })}
        progress={{
          label: t('detail.backlog.progress', { habit: habit.title }),
          valueText: t('detail.backlog.progressText', { done, total: data.items.length }),
        }}
        linkLabel={t('detail.backlog.edit')}
        linkAs={<RouterLink to={`/habits/${habit.id}?tab=plan`} />}
      />
      {moved ? (
        <Text variant="bodySm" tone="muted">
          {t('detail.backlog.moved', { count: moved })}
        </Text>
      ) : null}
      {groups.map((group) => (
        <Stack gap={1} key={group.id ?? 'loose'}>
          {group.title ? <StageHeading title={group.title} level={4} /> : null}
          <Stack
            as="ul"
            gap={1}
            aria-label={t('detail.backlog.items', { name: group.title ?? habit.title })}
          >
            {group.items.map((item) => (
              <BacklogItemRow
                key={item.id}
                as="li"
                title={item.title}
                done={false}
                readOnly
                readOnlyReason={t('detail.backlog.readOnly')}
              />
            ))}
          </Stack>
        </Stack>
      ))}
    </Stack>
  );
}

/**
 * The Plan tab of a goal (flow 15): the backlog of each calendar habit linked to it or to its
 * sub-goals, read only with a link to edit it in the habit, and the plan progress metric on top.
 */
export function GoalPlan({
  goal,
  habits,
  online,
}: {
  goal: Goal;
  habits: { id: string; title: string }[];
  online: boolean;
}) {
  const { t } = useTranslation('goals');
  const rowProps = useMetricRowProps();
  const planMetrics = goal.metrics.filter((metric) => metric.process_source === 'plan_progress');
  return (
    <Stack gap={5}>
      {planMetrics.map((metric) => (
        <MetricRow key={metric.id} {...rowProps(metric)} closed={goal.status !== 'active'} />
      ))}
      {habits.length ? (
        <Stack as="ul" gap={5} aria-label={t('detail.backlog.title')}>
          {habits.map((habit) => (
            <HabitBacklog key={habit.id} habit={habit} online={online} />
          ))}
        </Stack>
      ) : (
        <Text tone="muted">{t('detail.backlog.none')}</Text>
      )}
    </Stack>
  );
}
