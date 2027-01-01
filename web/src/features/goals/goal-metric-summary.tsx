import { Button, Link, SelectField, Stack, Text } from '@mikairo/ui';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router';
import { useMetricAmount } from '@/features/goals/goal-metric-format';
import { recordable } from '@/features/goals/goal-standing';
import { MetricTrend } from '@/features/goals/goal-metric-trend';
import type { Goal, GoalMetric, Subgoal } from '@/features/goals/use-goals';
import type { LocalDate } from '@/shared/lib/dates';

/** A metric with the goal or the part it belongs to. */
export type OwnedMetric = { metric: GoalMetric; owner: Goal | Subgoal };

/** Every metric of a goal and, after them, the ones of its parts. */
export const metricsOf = (goal: Goal): OwnedMetric[] =>
  [goal, ...goal.subgoals].flatMap((owner) => owner.metrics.map((metric) => ({ metric, owner })));

/** Where a metric stands in words: its value, its target and whether it reached its minimum. */
function useMetricSentence(today: LocalDate) {
  const { t } = useTranslation('goals');
  const amountOf = useMetricAmount();
  return ({ metric, owner }: OwnedMetric) => {
    const way = metric.direction === 'down' ? 'down' : 'up';
    const state = owner.status === 'active' ? 'active' : 'closed';
    const minimum = amountOf(metric, metric.minimum);
    const target = amountOf(metric, metric.target);
    const waiting = state === 'active' && owner.first_day > today;
    if (waiting || metric.current_value === null)
      return [
        t(`detail.metric.sentence.none.${waiting ? 'next' : state}`),
        t(`detail.metric.sentence.aims.${way}`, { minimum, target }),
      ].join(' ');
    const level = metric.reached_target ? 'target' : metric.reached_minimum ? 'minimum' : 'missing';
    return [
      t(`detail.metric.sentence.${state}.${way}`, {
        value: amountOf(metric, metric.current_value),
        target,
      }),
      t(`detail.metric.sentence.${state}.${level}`, { minimum }),
    ].join(' ');
  };
}

/** Who gives the value of a metric, in one line that leads there. */
function MetricSourceLine({
  metric,
  habitTitle,
  to,
  onLeave,
}: {
  metric: GoalMetric;
  habitTitle: string | undefined;
  to: string | undefined;
  onLeave: () => void;
}) {
  const { t } = useTranslation('goals');
  const source = metric.process_source;
  const words = !source
    ? t('detail.metric.origin.manual')
    : source !== 'habit_compliance' && source !== 'habit_total'
      ? t(`detail.metric.origin.${source}`)
      : habitTitle
        ? t('detail.metric.origin.habit', { habit: habitTitle })
        : t('detail.metric.origin.someHabit');
  if (!to)
    return (
      <Text variant="bodySm" tone="muted">
        {words}
      </Text>
    );
  return (
    <Link asChild variant="standalone">
      <RouterLink to={to} onClick={onLeave}>
        {words}
      </RouterLink>
    </Link>
  );
}

/**
 * The Metrics tab of the summary of a goal (owner, 01-01-2027): one metric at a time, with where it
 * stands in a sentence and its chart. Its values one by one are in the page of the goal.
 */
export function GoalMetricSummary({
  goal,
  shown,
  today,
  online,
  habitTitles,
  originOf,
  onLeave,
  onShow,
  onRecord,
}: {
  goal: Goal;
  /** The metric on screen. */
  shown: OwnedMetric;
  today: LocalDate;
  online: boolean;
  habitTitles: ReadonlyMap<string, string>;
  /** The address of what computes a metric. */
  originOf: (metric: GoalMetric) => string | undefined;
  /** Closes the summary when a link leads out of it. */
  onLeave: () => void;
  onShow: (metricId: string) => void;
  onRecord: (recording: OwnedMetric) => void;
}) {
  const { t } = useTranslation('goals');
  const sentenceOf = useMetricSentence(today);
  const { metric, owner } = shown;
  const all = metricsOf(goal);
  const inParts = all.some((item) => item.owner.id !== goal.id);
  return (
    <Stack gap={3}>
      {all.length > 1 ? (
        <SelectField
          label={
            owner.id === goal.id
              ? t('detail.metric.choose')
              : t('detail.metric.chooseOf', { part: owner.title })
          }
          placeholder={t('detail.metric.choose')}
          labels={{ empty: t('detail.metric.noValuesYet') }}
          options={all.map((item) => ({
            value: item.metric.id,
            label: item.metric.title,
            ...(inParts
              ? {
                  group:
                    item.owner.id === goal.id
                      ? t('detail.metric.ofGoal')
                      : t('detail.metric.ofPart', { part: item.owner.title }),
                }
              : {}),
          }))}
          value={metric.id}
          onValueChange={onShow}
        />
      ) : (
        <Text as="h3" variant="label" tone="muted">
          {metric.title}
        </Text>
      )}
      <Text>{sentenceOf(shown)}</Text>
      <MetricTrend
        key={metric.id}
        metric={metric}
        closed={owner.status !== 'active'}
        online={online}
      />
      <Stack direction="horizontal" gap={3} align="center" justify="between" wrap>
        <MetricSourceLine
          metric={metric}
          habitTitle={metric.habit ? habitTitles.get(metric.habit) : undefined}
          to={originOf(metric)}
          onLeave={onLeave}
        />
        {recordable(owner, today).includes(metric) ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={Plus}
            onClick={() => onRecord(shown)}
          >
            {t('actions.record')}
          </Button>
        ) : null}
      </Stack>
    </Stack>
  );
}
