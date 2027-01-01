import {
  ListRow,
  MetricRow,
  Pagination,
  ReadingRow,
  Stack,
  Text,
  toast,
  TrendLine,
} from '@mikairo/ui';
import { ListChecks, PiggyBank, Repeat } from 'lucide-react';
import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import {
  metricFormat,
  unitScale,
  useMetricAmount,
  useMetricRowProps,
  useUnitLabel,
} from '@/features/goals/goal-metric-format';
import {
  type Goal,
  type GoalMetric,
  type Subgoal,
  useDeleteReading,
  useMetricReadings,
} from '@/features/goals/use-goals';
import { describeError } from '@/shared/api/describe-error';
import { usePages } from '@/shared/hooks/use-pages';
import { formatLocalDate } from '@/shared/lib/dates';

const shortDate = { day: 'numeric', month: 'short' } as const;
/** The dates that fit under the chart in half a page. */
const CHART_LABELS = 5;

/**
 * The values of an outcome metric: how they moved and, below, each one, newest first (History, in
 * the web architecture). They are written on the device and synced later, so they work offline too
 * (flow 20, decision 4).
 */
function MetricValues({
  metric,
  online,
  pageSize,
  deletable,
}: {
  metric: GoalMetric;
  online: boolean;
  pageSize: number;
  deletable: boolean;
}) {
  const { t, i18n } = useTranslation('goals');
  const locale = i18n.language;
  const readings = useMetricReadings(metric.id, online);
  const remove = useDeleteReading();
  const unitOf = useUnitLabel();
  const amountOf = useMetricAmount();
  const rows = readings.data ?? [];
  const { shown, pagination } = usePages(
    rows,
    pageSize,
    t('detail.metric.historyPages', { metric: metric.title }),
  );
  if (!readings.data)
    return online ? null : <Text tone="muted">{t('detail.metric.historyOffline')}</Text>;
  if (rows.length === 0) return <Text tone="muted">{t('detail.metric.historyEmpty')}</Text>;
  const scale = unitScale(metric);
  const guide = (level: 'minimum' | 'target') => ({
    label: t(`detail.metric.${level}`),
    text: amountOf(metric, metric[level]),
    value: metric[level] / scale,
  });
  return (
    <>
      {rows.length > 1 ? (
        <TrendLine
          label={t('detail.metric.trend', { metric: metric.title })}
          tableHeaders={{ period: t('detail.sheet.date'), value: t('detail.sheet.value') }}
          labelEvery={Math.ceil(rows.length / CHART_LABELS)}
          guides={[guide('minimum'), guide('target')]}
          points={[...rows].reverse().map((reading) => ({
            label: formatLocalDate(reading.local_date, locale, shortDate),
            value: reading.value / scale,
            text: amountOf(metric, reading.value),
          }))}
        />
      ) : null}
      <Stack as="ul" gap={1} aria-label={t('detail.metric.history', { metric: metric.title })}>
        {shown.map((reading, index) => {
          const common = {
            as: 'li' as const,
            divider: index > 0,
            date: reading.local_date,
            locale,
            value: reading.value / scale,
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
          if (!deletable) return <ReadingRow key={reading.id} {...common} />;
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
      <Pagination {...pagination} />
    </>
  );
}

const SOURCE_ICONS = {
  habit_compliance: Repeat,
  habit_total: Repeat,
  plan_progress: ListChecks,
  task_progress: ListChecks,
  savings_total: PiggyBank,
} as const;

/** Where the value of a computed metric comes from, with the way there. */
function MetricOrigin({
  metric,
  habitTitle,
  link,
}: {
  metric: GoalMetric;
  habitTitle: string | undefined;
  link: ReactElement | undefined;
}) {
  const { t } = useTranslation('goals');
  const source = metric.process_source;
  if (!source) return null;
  const ofHabit = source === 'habit_compliance' || source === 'habit_total';
  const row = {
    icon: SOURCE_ICONS[source],
    title: ofHabit && habitTitle ? habitTitle : t(`form.sources.${source}`),
    description: !ofHabit
      ? t(`measure.source.${source}`)
      : habitTitle
        ? t(`measure.source.${source}`, { habit: habitTitle })
        : t('measure.source.habit'),
  };
  return link ? (
    <ListRow {...row} control="chevron" asChild>
      {link}
    </ListRow>
  ) : (
    <ListRow {...row} />
  );
}

/**
 * A metric of a goal or of one of its parts, as an item of a list: its value between its start, its
 * minimum and its target and, beside it, its values or where they come from (flow 14, steps 1 to 3).
 */
export function MetricBlock({
  metric,
  owner,
  online,
  habitTitle,
  pageSize,
  deletable = false,
  addLabel,
  onAdd,
  originLink,
}: {
  metric: GoalMetric;
  owner: Goal | Subgoal;
  online: boolean;
  habitTitle: string | undefined;
  /** The values on each page of its history. */
  pageSize: number;
  /** Lets a mistaken value be taken out. */
  deletable?: boolean;
  addLabel: string;
  /** Left out when it takes no value now. */
  onAdd: (() => void) | undefined;
  /** The way to what computes it. */
  originLink: ReactElement | undefined;
}) {
  const rowProps = useMetricRowProps();
  const outcome = metric.kind === 'outcome';
  const add = onAdd ? { addValueLabel: addLabel, onAddValue: onAdd } : {};
  return (
    <Stack as="li" columns={2} gap={6}>
      <MetricRow
        {...rowProps(metric)}
        // What computes it is beside it.
        description={undefined}
        {...add}
        size="lg"
        closed={owner.status !== 'active'}
      />
      <Stack gap={3}>
        {outcome ? (
          <MetricValues
            metric={metric}
            online={online}
            pageSize={pageSize}
            deletable={deletable && owner.status === 'active'}
          />
        ) : (
          <MetricOrigin metric={metric} habitTitle={habitTitle} link={originLink} />
        )}
      </Stack>
    </Stack>
  );
}
