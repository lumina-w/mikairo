import { MetricRow, ReadingRow, Stack, Text, toast } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type Goal,
  type GoalMetric,
  type Subgoal,
  useDeleteReading,
  useMetricReadings,
  useRecordReading,
} from '@/features/goals/use-goals';
import {
  metricFormat,
  useMetricRowProps,
  unitScale,
  useUnitLabel,
} from '@/features/goals/goal-metric-format';
import { type RecordedValue, ValueSheet } from '@/features/goals/value-sheet';
import { describeError } from '@/shared/api/describe-error';
import type { WeekStartDay } from '@/shared/lib/dates';

/**
 * The readings of one outcome metric, newest day first, with delete while the goal is open. Values
 * are written on the device and synced later, so they work offline too (flow 20, decision 4).
 */
function ReadingHistory({
  metric,
  open,
  online,
}: {
  metric: GoalMetric;
  open: boolean;
  online: boolean;
}) {
  const { t, i18n } = useTranslation('goals');
  const readings = useMetricReadings(metric.id, online);
  const remove = useDeleteReading();
  const unitOf = useUnitLabel();
  if (!readings.data) return null;
  if (readings.data.length === 0)
    return <Text tone="muted">{t('detail.metric.historyEmpty')}</Text>;
  return (
    <Stack as="ul" gap={1} aria-label={t('detail.metric.history', { metric: metric.title })}>
      {readings.data.map((reading, index) => {
        const common = {
          as: 'li' as const,
          divider: index > 0,
          date: reading.local_date,
          locale: i18n.language,
          value: reading.value / unitScale(metric),
          unit: unitOf(metric),
          numberFormat: metricFormat(metric),
          ...(reading.note ? { note: reading.note } : {}),
        };
        if (reading.is_start)
          return (
            <ReadingRow
              key={reading.id}
              {...common}
              isStart
              startLabel={t('detail.metric.start')}
            />
          );
        if (!open) return <ReadingRow key={reading.id} {...common} />;
        const deleting = remove.isPending && remove.variables === reading.id;
        return (
          <ReadingRow
            key={reading.id}
            {...common}
            deleteLabel={(date) => t('detail.metric.delete', { date })}
            onDelete={() =>
              void remove.mutateAsync(reading.id).then(
                () => toast(t('detail.sheet.deleted')),
                (error: unknown) => toast(describeError(error)),
              )
            }
            {...(deleting
              ? { deleting: true as const, deletingReason: t('detail.metric.deleting') }
              : { deleting: false as const })}
          />
        );
      })}
    </Stack>
  );
}

/**
 * The Metrics tab (flow 14, steps 1 to 3): each metric of the goal and its sub-goals with its
 * value against its minimum and target; outcome metrics take values through the ReadingSheet and
 * list their history, process metrics are computed from their habit.
 */
export function GoalMetrics({
  goal,
  today,
  weekStartDay,
  online,
  habitTitles,
}: {
  goal: Goal;
  today: string;
  weekStartDay: WeekStartDay;
  online: boolean;
  habitTitles: ReadonlyMap<string, string>;
}) {
  const { t } = useTranslation(['goals', 'habitForm']);
  const rowProps = useMetricRowProps();
  const record = useRecordReading();
  const [adding, setAdding] = useState<{ metric: GoalMetric; owner: Goal | Subgoal }>();
  const [banner, setBanner] = useState<string>();

  const groups: { owner: Goal | Subgoal; heading?: string }[] = [
    { owner: goal },
    ...goal.subgoals.map((sub) => ({ owner: sub, heading: sub.title })),
  ];

  const close = () => {
    setAdding(undefined);
    setBanner(undefined);
  };
  const save = (metric: GoalMetric, reading: RecordedValue) =>
    void record
      .mutateAsync({
        metricId: metric.id,
        body: { local_date: reading.localDate, value: reading.value, note: reading.note || null },
      })
      .then(
        () => {
          close();
          toast(t('detail.sheet.saved'), { tone: 'success' });
        },
        // The server checks the value when it syncs; a refusal lands in the sync report.
        (error: unknown) => setBanner(describeError(error)),
      );

  return (
    <Stack gap={6}>
      {groups.map(({ owner, heading }) => {
        const open = owner.status === 'active';
        return (
          <Stack as="section" gap={3} key={owner.id}>
            {heading ? (
              <Text as="h2" variant="heading3">
                {heading}
              </Text>
            ) : null}
            {owner.metrics.length === 0 ? (
              <Text tone="muted">{t('detail.metric.noValuesYet')}</Text>
            ) : (
              <Stack as="ul" gap={5}>
                {owner.metrics.map((metric) => {
                  const base = rowProps(
                    metric,
                    metric.habit ? habitTitles.get(metric.habit) : undefined,
                  );
                  const outcome = metric.kind === 'outcome';
                  const add =
                    outcome && open
                      ? {
                          addValueLabel: t('detail.metric.add'),
                          onAddValue: () => setAdding({ metric, owner }),
                        }
                      : {};
                  return (
                    <Stack as="li" gap={3} key={metric.id}>
                      <MetricRow {...base} {...add} closed={!open} />
                      {outcome ? (
                        <ReadingHistory metric={metric} open={open} online={online} />
                      ) : null}
                    </Stack>
                  );
                })}
              </Stack>
            )}
          </Stack>
        );
      })}
      {adding ? (
        <ValueSheet
          of={{
            ...adding.metric,
            first_day: adding.owner.first_day,
            deadline: adding.owner.deadline,
          }}
          today={today}
          weekStartDay={weekStartDay}
          saving={record.isPending}
          problem={banner}
          onClose={close}
          onSave={(reading) => save(adding.metric, reading)}
        />
      ) : null}
    </Stack>
  );
}
