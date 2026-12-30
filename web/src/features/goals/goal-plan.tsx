import { MetricRow, Stack, Text } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { OWN_SOURCES } from '@/features/goals/goal-draft';
import { useMetricRowProps } from '@/features/goals/goal-metric-format';
import type { Goal } from '@/features/goals/use-goals';
import { RoutineBoard } from '@/features/routines/routine-board';
import { GoalTasks } from '@/features/tasks/goal-tasks';
import { HabitPlanOverview } from '@/features/habits/habit-plan/habit-plan-overview';
import type { LocalDate, WeekRule } from '@/shared/lib/dates';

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
  weekRule,
  online,
}: {
  goal: Goal;
  habits: { id: string; title: string }[];
  today: LocalDate;
  timeZone: string;
  weekRule: WeekRule;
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
          weekRule={weekRule}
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
              <HabitPlanOverview key={habit.id} as="li" habit={habit} online={online} />
            ))}
          </Stack>
        </Stack>
      ) : null}
    </Stack>
  );
}
