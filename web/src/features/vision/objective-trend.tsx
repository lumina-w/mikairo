import { Text, TrendLine } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { unitScale } from '@/features/goals/goal-metric-format';
import { type DatedValue, savedByDay } from '@/features/savings/saved-by-day';
import { type SavingsPlanList, usePlansMovements } from '@/features/savings/use-savings';
import { DetailPanel } from '@/features/today/detail/detail-dialog';
import type { Objective } from '@/features/vision/use-vision';
import { useVisionText } from '@/features/vision/vision-format';
import { formatLocalDate } from '@/shared/lib/dates';

/** The dates that fit under the chart on a phone. */
const CHART_LABELS = 4;

/**
 * How an objective moved, oldest first, with its target on the axis; from two days with a value on.
 * One that a habit counts or an achievement has no dated history, so it has no chart.
 */
export function ObjectiveTrend({
  objective,
  points,
}: {
  objective: Objective;
  points: readonly DatedValue[];
}) {
  const { t, i18n } = useTranslation(['vision', 'goals']);
  const { amount } = useVisionText();
  if (objective.target === null) return null;
  if (points.length < 2) return <Text tone="muted">{t('values.trendLater')}</Text>;
  const scale = unitScale(objective);
  return (
    <TrendLine
      label={t('values.trend')}
      tableHeaders={{ period: t('goals:detail.sheet.date'), value: t('goals:detail.sheet.value') }}
      labelEvery={Math.ceil(points.length / CHART_LABELS)}
      guides={[
        {
          label: t('goals:form.target'),
          text: amount(objective, objective.target),
          value: objective.target / scale,
          onAxis: true,
        },
      ]}
      points={points.map(({ local_date: day, value }) => ({
        label: formatLocalDate(day, i18n.language, { day: 'numeric', month: 'short' }),
        value: value / scale,
        text: amount(objective, value),
      }))}
    />
  );
}

/** The same for what its savings plans add up, from their movements. */
export function SavedTrend({
  objective,
  plans,
  online,
}: {
  objective: Objective;
  plans: SavingsPlanList['plans'];
  online: boolean;
}) {
  const movements = usePlansMovements(
    plans.map(({ id }) => id),
    online,
  );
  return (
    <DetailPanel
      loading={!movements.data && !movements.error}
      error={movements.data ? null : movements.error}
      onRetry={movements.refetch}
    >
      {movements.data ? (
        <ObjectiveTrend objective={objective} points={savedByDay(plans, movements.data)} />
      ) : null}
    </DetailPanel>
  );
}
