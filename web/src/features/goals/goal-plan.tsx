import { GoalPaceRow, ListRow, ProgressBar, Stack, Text } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { isBehind, isRunning, minimumReached } from '@/features/goals/goal-standing';
import type { GoalLinks } from '@/features/goals/use-goal-links';
import { useGoalPeriod } from '@/features/goals/use-goal-period';
import { type Goal, useAllGoals } from '@/features/goals/use-goals';
import { HabitPlanOverview } from '@/features/habits/habit-plan/habit-plan-overview';
import { RoutineBoard } from '@/features/routines/routine-board';
import { GoalTasks } from '@/features/tasks/goal-tasks';
import type { LocalDate, WeekRule } from '@/shared/lib/dates';

/** The parts of a goal, which have no page of their own, each with its bar. */
function Parts({ goal }: { goal: Goal }) {
  const { t, i18n } = useTranslation('goals');
  if (goal.subgoals.length === 0) return null;
  return (
    <Stack as="section" gap={3} aria-labelledby="goal-parts">
      <Text as="h2" id="goal-parts" variant="heading3">
        {t('detail.subgoals')}
      </Text>
      <Stack as="ul" gap={4} aria-labelledby="goal-parts">
        {goal.subgoals.map((sub, index) => (
          <GoalPaceRow
            key={sub.id}
            as="li"
            divider={index > 0}
            title={sub.title}
            horizonLabel={t(`horizonGoal.${goal.horizon}`)}
            progress={sub.progress_pct}
            expected={sub.expected_pct}
            minimumReached={minimumReached(sub)}
            status={sub.status}
            statusLabel={t(`status.${sub.status}`)}
            labels={{ progress: t('pace.progress'), expected: t('pace.expected') }}
            progressText={(progress, expected) => t('pace.text', { progress, expected })}
            locale={i18n.language}
          />
        ))}
      </Stack>
    </Stack>
  );
}

/** The goals of a shorter horizon that lead to this one, each with its bar and its summary. */
function Steps({
  goal,
  today,
  online,
  links,
}: {
  goal: Goal;
  today: LocalDate;
  online: boolean;
  links: GoalLinks;
}) {
  const { t } = useTranslation('goals');
  const all = useAllGoals(online);
  const period = useGoalPeriod(today);
  const steps = (all.data ?? []).filter(({ parent }) => parent === goal.id);
  if (steps.length === 0) return null;
  return (
    <Stack as="section" gap={3} aria-labelledby="goal-steps">
      <Stack gap={1}>
        <Text as="h2" id="goal-steps" variant="heading3">
          {t('detail.steps')}
        </Text>
        <Text variant="bodySm" tone="muted">
          {t('detail.stepsHint')}
        </Text>
      </Stack>
      <Stack as="ul" gap={4} aria-labelledby="goal-steps">
        {steps.map((step) => {
          const running = isRunning(step, today);
          return (
            <Stack key={step.id} as="li" gap={1}>
              <ListRow
                title={step.title}
                description={t('detail.stepLine', {
                  horizon: t(`horizonGoal.${step.horizon}`),
                  period: period.name(step),
                  progress: Math.round(step.progress_pct),
                })}
                control="chevron"
                asChild
              >
                {links.goalLink(step.id)}
              </ListRow>
              <ProgressBar
                size="sm"
                label={step.title}
                max={100}
                value={step.progress_pct}
                valueText={t('card.progress', { progress: Math.round(step.progress_pct) })}
                tone={
                  isBehind(step, today) ? 'warning' : minimumReached(step) ? 'success' : 'action'
                }
                disabled={step.status !== 'active'}
                {...(running ? { pace: step.expected_pct } : {})}
              />
            </Stack>
          );
        })}
      </Stack>
    </Stack>
  );
}

/**
 * The Plan tab of a goal: its parts and the goals that lead to it, its tasks (flow 22), its weekly
 * routine (flow 23), then the backlog of each calendar habit linked to it or to its sub-goals
 * (flow 15), read only with a link to edit it in the habit.
 */
export function GoalPlan({
  goal,
  habits,
  today,
  timeZone,
  weekRule,
  online,
  links,
}: {
  goal: Goal;
  habits: { id: string; title: string }[];
  today: LocalDate;
  timeZone: string;
  weekRule: WeekRule;
  online: boolean;
  links: GoalLinks;
}) {
  const { t } = useTranslation(['goals', 'routines']);
  return (
    <Stack gap={6}>
      <Parts goal={goal} />
      <Steps goal={goal} today={today} online={online} links={links} />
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
