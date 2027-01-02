import { ListRow, ListSection } from '@mikairo/ui';
import { Flag, Tag, Telescope } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { GoalLinks } from '@/features/goals/use-goal-links';
import { useHabitFeeds } from '@/features/habits/habit-detail/use-habit-feeds';
import type { Habit } from '@/features/habits/use-habits';
import { DetailPanel } from '@/features/today/detail/detail-dialog';

/** What a habit feeds: its goal, the objective behind it and its label, each with its link. */
export function HabitFeeds({ habit, links }: { habit: Habit; links: GoalLinks }) {
  const { t } = useTranslation('habitDetail');
  const { goal, objective, label, loading, error, refetch } = useHabitFeeds(habit);
  const nothing = !habit.goal && !habit.checkpoint && !habit.label;
  return (
    <DetailPanel loading={loading} error={error} onRetry={refetch}>
      {nothing || goal || objective || label ? (
        <ListSection title={t('page.feeds.title')}>
          {nothing ? (
            <ListRow
              as="li"
              icon={Flag}
              title={t('page.feeds.none')}
              {...(habit.status === 'active' ? { description: t('page.feeds.noneHint') } : {})}
            />
          ) : null}
          {goal ? (
            <ListRow
              as="li"
              divider
              icon={Flag}
              title={goal.title}
              description={
                goal.parent.id === goal.id
                  ? t('page.feeds.goal')
                  : t('page.feeds.subgoal', { goal: goal.parent.title })
              }
              control="chevron"
              asChild
            >
              {/* A sub-goal has no page: its parent does. */}
              {links.goalLink(goal.parent.id)}
            </ListRow>
          ) : null}
          {objective ? (
            <ListRow
              as="li"
              divider
              icon={Telescope}
              title={objective.title}
              description={t('page.feeds.objective')}
              control="chevron"
              asChild
            >
              {links.objectiveLink({ id: objective.id, title: objective.title })}
            </ListRow>
          ) : null}
          {label ? (
            <ListRow
              as="li"
              divider
              icon={Tag}
              title={label.name}
              description={t('page.feeds.label')}
              control="chevron"
              asChild
            >
              <Link to={`/labels/${label.id}`} />
            </ListRow>
          ) : null}
        </ListSection>
      ) : null}
    </DetailPanel>
  );
}
