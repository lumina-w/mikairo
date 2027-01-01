import { ListRow, MetricRow, Pagination, ReadingRow, Stack, Text, toast } from '@mikairo/ui';
import { ListChecks, PiggyBank, Repeat } from 'lucide-react';
import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import {
  metricFormat,
  unitScale,
  useMetricRowProps,
  useUnitLabel,
} from '@/features/goals/goal-metric-format';
import { MetricChart, MetricTrend } from '@/features/goals/goal-metric-trend';
import {
  type Goal,
  type GoalMetric,
  type Subgoal,
  useDeleteReading,
  useMetricReadings,
} from '@/features/goals/use-goals';
import { describeError } from '@/shared/api/describe-error';
import { usePages } from '@/shared/hooks/use-pages';

/** Ten a page, as every history of a page. */
const PAGE_SIZE = 10;

/**
 * The values of an outcome metric: how they moved and, below, each one, newest first (History, in
 * the web architecture). They are written on the device and synced later, so they work offline too
 * (flow 20, decision 4).
 */
function MetricValues({
  metric,
  online,
  deletable,
}: {
  metric: GoalMetric;
  online: boolean;
  /** Lets a mistaken value be taken out. */
  deletable: boolean;
}) {
  const { t, i18n } = useTranslation('goals');
  const locale = i18n.language;
  const readings = useMetricReadings(metric.id, online);
  const remove = useDeleteReading();
  const unitOf = useUnitLabel();
  const rows = readings.data ?? [];
  const { shown, pagination } = usePages(
    rows,
    PAGE_SIZE,
    t('detail.metric.historyPages', { metric: metric.title }),
  );
  if (!readings.data)
    return online ? null : <Text tone="muted">{t('detail.metric.historyOffline')}</Text>;
  if (rows.length === 0) return <Text tone="muted">{t('detail.metric.historyEmpty')}</Text>;
  const scale = unitScale(metric);
  return (
    <>
      <MetricChart metric={metric} points={[...rows].reverse()} />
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
 * minimum and its target and, beside it, its chart with its values or with where they come from
 * (flow 14, steps 1 to 3).
 */
export function MetricBlock({
  metric,
  owner,
  online,
  habitTitle,
  onAdd,
  originLink,
}: {
  metric: GoalMetric;
  owner: Goal | Subgoal;
  online: boolean;
  habitTitle: string | undefined;
  /** Left out when it takes no value now. */
  onAdd: (() => void) | undefined;
  /** The way to what computes it. */
  originLink: ReactElement | undefined;
}) {
  const { t } = useTranslation('goals');
  const rowProps = useMetricRowProps();
  const closed = owner.status !== 'active';
  const outcome = metric.kind === 'outcome';
  const add = onAdd ? { addValueLabel: t('detail.metric.add'), onAddValue: onAdd } : {};
  return (
    <Stack as="li" columns={2} gap={6}>
      <MetricRow
        {...rowProps(metric)}
        // What computes it is beside it.
        description={undefined}
        {...add}
        size="lg"
        closed={closed}
      />
      <Stack gap={3}>
        {outcome ? (
          <MetricValues metric={metric} online={online} deletable={!closed} />
        ) : (
          <>
            <MetricTrend metric={metric} closed={closed} online={online} />
            <MetricOrigin metric={metric} habitTitle={habitTitle} link={originLink} />
          </>
        )}
      </Stack>
    </Stack>
  );
}
