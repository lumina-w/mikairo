import { ListRow, ListSection, Stack, Text } from '@mikairo/ui';
import { CornerDownRight, Telescope } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { GoalCover, GoalFigures, GoalState } from '@/features/goals/goal-overview';
import type { GoalLinks } from '@/features/goals/use-goal-links';
import { useGoalPeriod } from '@/features/goals/use-goal-period';
import { useGoalQuarter } from '@/features/goals/use-goal-quarter';
import type { Goal } from '@/features/goals/use-goals';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';

/** The Summary tab: why the goal matters, how it stands, what it leads to and its facts. */
export function GoalSummary({
  goal,
  above,
  today,
  links,
}: {
  goal: Goal;
  /** The goals of a longer horizon it is a step of, the longest first. */
  above: readonly Goal[];
  today: LocalDate;
  links: GoalLinks;
}) {
  const { t, i18n } = useTranslation('goals');
  const period = useGoalPeriod(today);
  const { objective } = goal;
  const quarter = useGoalQuarter()(goal);
  // The quarterly objective is already a row when the goal hangs from it.
  const stage = above.some(({ id }) => id === quarter?.goal) ? undefined : quarter;
  const facts = [
    { title: t('detail.verification'), description: goal.verification },
    {
      title: t('detail.deadline'),
      description: formatLocalDate(goal.deadline, i18n.language, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    },
    ...(goal.notes ? [{ title: t('detail.notes'), description: goal.notes }] : []),
  ];
  return (
    <Stack gap={6}>
      <GoalState goal={goal} today={today} />
      <GoalCover goal={goal} today={today} layout="overlay" />
      <GoalFigures goal={goal} today={today} />
      <ListSection title={t('detail.leads')}>
        {objective ? (
          <ListRow
            as="li"
            icon={Telescope}
            title={objective.title}
            description={t('detail.objective')}
            control="chevron"
            asChild
          >
            {links.objectiveLink(objective)}
          </ListRow>
        ) : quarter ? null : (
          <ListRow
            as="li"
            icon={Telescope}
            title={t('card.noObjective')}
            {...(goal.status === 'active' ? { description: t('detail.noObjectiveHint') } : {})}
          />
        )}
        {stage && (stage.goal ?? objective) ? (
          <ListRow
            as="li"
            divider={objective !== null}
            icon={CornerDownRight}
            title={stage.title}
            description={t('detail.ofQuarter', { quarter: stage.quarter })}
            control="chevron"
            asChild
          >
            {stage.goal
              ? links.goalLink(stage.goal)
              : objective
                ? links.objectiveLink(objective)
                : null}
          </ListRow>
        ) : null}
        {above.map((item, index) => (
          <ListRow
            key={item.id}
            as="li"
            divider={index > 0 || Boolean(objective ?? stage)}
            icon={CornerDownRight}
            title={item.title}
            description={t('detail.stepLine', {
              horizon: t(`horizonGoal.${item.horizon}`),
              period: period.name(item),
              progress: Math.round(item.progress_pct),
            })}
            control="chevron"
            asChild
          >
            {links.goalLink(item.id)}
          </ListRow>
        ))}
      </ListSection>
      <Stack as="section" gap={2} aria-labelledby="goal-facts">
        <Text as="h2" id="goal-facts" variant="heading3">
          {t('detail.facts')}
        </Text>
        <Stack as="ul" gap={2} columns={2} aria-labelledby="goal-facts">
          {facts.map((fact) => (
            <ListRow key={fact.title} as="li" {...fact} />
          ))}
        </Stack>
      </Stack>
    </Stack>
  );
}
