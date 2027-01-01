import { Text, TrendLine } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { unitScale, useMetricAmount } from '@/features/goals/goal-metric-format';
import {
  type GoalMetric,
  type MetricDayValue,
  useMetricHistory,
  useMetricReadings,
} from '@/features/goals/use-goals';
import { DetailPanel } from '@/features/today/detail/detail-dialog';
import { formatLocalDate } from '@/shared/lib/dates';

const shortDate = { day: 'numeric', month: 'short' } as const;
/** The dates that fit under the chart on a phone. */
const CHART_LABELS = 4;

/** How a metric moved, oldest first, with its minimum and its target on the axis; from two values on. */
export function MetricChart({
  metric,
  points,
}: {
  metric: GoalMetric;
  points: readonly MetricDayValue[];
}) {
  const { t, i18n } = useTranslation('goals');
  const amountOf = useMetricAmount();
  if (points.length < 2) return null;
  const scale = unitScale(metric);
  const guide = (level: 'minimum' | 'target') => ({
    label: t(`detail.metric.${level}`),
    text: amountOf(metric, metric[level]),
    value: metric[level] / scale,
    onAxis: true as const,
  });
  return (
    <TrendLine
      label={t('detail.metric.trend', { metric: metric.title })}
      tableHeaders={{ period: t('detail.sheet.date'), value: t('detail.sheet.value') }}
      labelEvery={Math.ceil(points.length / CHART_LABELS)}
      guides={[guide('minimum'), guide('target')]}
      points={points.map(({ local_date: day, value }) => ({
        label: formatLocalDate(day, i18n.language, shortDate),
        value: value / scale,
        text: amountOf(metric, value),
      }))}
    />
  );
}

interface TrendProps {
  metric: GoalMetric;
  /** Its goal is over, so no more values come. */
  closed: boolean;
  online: boolean;
}

/** The chart of the values the person records, the ones of this device included. */
function RecordedTrend({ metric, closed, online }: TrendProps) {
  const { t } = useTranslation('goals');
  const { data, error, isPending, refetch } = useMetricReadings(metric.id, online);
  return (
    <DetailPanel
      loading={online && isPending && !data}
      error={data ? null : error}
      onRetry={() => void refetch()}
    >
      {!data ? (
        online ? null : (
          <Text tone="muted">{t('detail.metric.historyOffline')}</Text>
        )
      ) : data.length > 1 ? (
        <MetricChart metric={metric} points={[...data].reverse()} />
      ) : closed ? null : (
        <Text tone="muted">{t('detail.metric.chartLater')}</Text>
      )}
    </DetailPanel>
  );
}

/** The chart of a computed metric, a value per day (flow 14, step 3). */
function ComputedTrend({ metric, closed, online }: TrendProps) {
  const { t } = useTranslation('goals');
  const { data, error, isPending, refetch } = useMetricHistory(metric.id, online);
  return (
    <DetailPanel
      loading={online && isPending}
      error={data ? null : error}
      onRetry={() => void refetch()}
    >
      {!data ? (
        online ? null : (
          <Text tone="muted">{t('detail.metric.historyOffline')}</Text>
        )
      ) : data.length > 1 ? (
        <MetricChart metric={metric} points={data} />
      ) : closed && data.length > 0 ? null : (
        <Text tone="muted">{t(`detail.metric.${closed ? 'chartGone' : 'chartLater'}`)}</Text>
      )}
    </DetailPanel>
  );
}

/** How a metric moved, recorded or computed, or why there is no chart yet. */
export function MetricTrend(props: TrendProps) {
  return props.metric.kind === 'outcome' ? (
    <RecordedTrend {...props} />
  ) : (
    <ComputedTrend {...props} />
  );
}
