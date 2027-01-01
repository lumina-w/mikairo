import { Stack, Text } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { MetricBlock } from '@/features/goals/goal-metric-block';
import { recordable } from '@/features/goals/goal-standing';
import { RecordValue } from '@/features/goals/record-value';
import type { GoalLinks } from '@/features/goals/use-goal-links';
import type { Goal, GoalMetric, Subgoal } from '@/features/goals/use-goals';
import type { LocalDate, WeekStartDay } from '@/shared/lib/dates';

/** Ten a page, as every history of a page. */
const PAGE_SIZE = 10;

/**
 * The Metrics tab (flow 14, steps 1 to 3): each metric of the goal and of its parts with its value
 * and its history; an outcome metric takes values here, a process one leads to what computes it.
 */
export function GoalMetrics({
  goal,
  today,
  weekStartDay,
  online,
  habitTitles,
  links,
}: {
  goal: Goal;
  today: LocalDate;
  weekStartDay: WeekStartDay;
  online: boolean;
  habitTitles: ReadonlyMap<string, string>;
  links: GoalLinks;
}) {
  const { t } = useTranslation('goals');
  const [adding, setAdding] = useState<{ metric: GoalMetric; owner: Goal | Subgoal }>();

  const originLink = ({ habit, process_source: source }: GoalMetric) => {
    if (habit) return links.habitLink(habit);
    if (source === 'savings_total')
      return goal.objective ? links.objectiveLink(goal.objective) : undefined;
    return source === 'plan_progress' || source === 'task_progress' ? (
      <Link to={`/goals/${goal.id}?tab=plan`} replace />
    ) : undefined;
  };

  return (
    <Stack gap={8}>
      {[goal, ...goal.subgoals].map((owner) => {
        const open = recordable(owner, today);
        const heading = `goal-metrics-${owner.id}`;
        return (
          <Stack as="section" gap={3} key={owner.id} aria-labelledby={heading}>
            <Text as="h2" id={heading} variant="heading3">
              {owner.id === goal.id ? t('detail.metrics') : owner.title}
            </Text>
            {owner.metrics.length === 0 ? (
              <Text tone="muted">{t('detail.metric.noValuesYet')}</Text>
            ) : (
              <Stack as="ul" gap={8} aria-labelledby={heading}>
                {owner.metrics.map((metric) => (
                  <MetricBlock
                    key={metric.id}
                    metric={metric}
                    owner={owner}
                    online={online}
                    habitTitle={metric.habit ? habitTitles.get(metric.habit) : undefined}
                    pageSize={PAGE_SIZE}
                    deletable
                    addLabel={t('detail.metric.add')}
                    onAdd={open.includes(metric) ? () => setAdding({ metric, owner }) : undefined}
                    originLink={originLink(metric)}
                  />
                ))}
              </Stack>
            )}
          </Stack>
        );
      })}
      {adding ? (
        <RecordValue
          {...adding}
          today={today}
          weekStartDay={weekStartDay}
          onClose={() => setAdding(undefined)}
        />
      ) : null}
    </Stack>
  );
}
