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
import { OWN_SOURCES } from '@/features/goals/goal-draft';
import { useMetricRowProps } from '@/features/goals/goal-metric-format';
import type { Goal } from '@/features/goals/use-goals';
import { RoutineBoard } from '@/features/routines/routine-board';
import { GoalTasks } from '@/features/tasks/goal-tasks';
import { itemsOf, stagesOf } from '@/features/habits/habit-plan/backlog-order';
import { useBacklog } from '@/features/habits/habit-plan/use-backlog';
import type { LocalDate, WeekStartDay } from '@/shared/lib/dates';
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
 * The Plan tab of a goal: its tasks (flow 22), its weekly routine (flow 23), then the backlog of each calendar habit linked to it
 * or to its sub-goals (flow 15), read only with a link to edit it in the habit. The metrics that
 * read either of them go on top.
 */
export function GoalPlan({
  goal,
  habits,
  today,
  timeZone,
  weekStartDay,
  online,
}: {
  goal: Goal;
  habits: { id: string; title: string }[];
  today: LocalDate;
  timeZone: string;
  weekStartDay: WeekStartDay;
  online: boolean;
}) {
  const { t } = useTranslation(['goals', 'routines']);
  const rowProps = useMetricRowProps();
  const planMetrics = goal.metrics.filter(
    (metric) => metric.process_source && OWN_SOURCES.includes(metric.process_source),
  );
  return (
    <Stack gap={5}>
      {planMetrics.map((metric) => (
        <MetricRow key={metric.id} {...rowProps(metric)} closed={goal.status !== 'active'} />
      ))}
      <GoalTasks goal={goal} today={today} timeZone={timeZone} online={online} />
      <Stack as="section" gap={3} aria-labelledby="goal-routine">
        <Text as="h2" id="goal-routine" variant="heading3">
          {t('routines:title')}
        </Text>
        <RoutineBoard
          owner={{ kind: 'goal', id: goal.id }}
          habitIds={[...goal.habits, ...goal.subgoals.flatMap((sub) => sub.habits)]}
          today={today}
          weekStartDay={weekStartDay}
          online={online}
        />
      </Stack>
      {habits.length ? (
        <Stack as="section" gap={3}>
          <Text as="h2" variant="heading3">
            {t('detail.plans')}
          </Text>
          <Stack as="ul" gap={5} aria-label={t('detail.backlog.title')}>
            {habits.map((habit) => (
              <HabitBacklog key={habit.id} habit={habit} online={online} />
            ))}
          </Stack>
        </Stack>
      ) : null}
    </Stack>
  );
}
