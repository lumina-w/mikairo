import {
  Banner,
  MetricRow,
  ReadingRow,
  ReadingSheet,
  type ReadingSheetErrors,
  type ReadingSheetSaveProps,
  Stack,
  Text,
  toast,
} from '@mikairo/ui';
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
import { metricFormat, useMetricRowProps, useUnitLabel } from '@/features/goals/goal-metric-format';
import { describeError } from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';
import { formatLocalDate, type WeekStartDay } from '@/shared/lib/dates';

/** The readings of one outcome metric, newest day first, with delete while the goal is open. */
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
          value: reading.value,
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
                () => {
                  void readings.refetch();
                  toast(t('detail.sheet.deleted'));
                },
                (error: unknown) => toast(describeError(error)),
              )
            }
            {...(!online
              ? { deleteDisabled: true as const, deleteDisabledReason: t('detail.offlineReason') }
              : deleting
                ? { deleting: true as const, deletingReason: t('detail.metric.deleting') }
                : {})}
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
  const { t, i18n } = useTranslation(['goals', 'habitForm']);
  const locale = i18n.language;
  const rowProps = useMetricRowProps();
  const unitOf = useUnitLabel();
  const record = useRecordReading();
  const [adding, setAdding] = useState<{ metric: GoalMetric; owner: Goal | Subgoal }>();
  const [errors, setErrors] = useState<ReadingSheetErrors>();
  const [banner, setBanner] = useState<string>();

  const groups: { owner: Goal | Subgoal; heading?: string }[] = [
    { owner: goal },
    ...goal.subgoals.map((sub) => ({ owner: sub, heading: sub.title })),
  ];
  const lastDay = (owner: Goal | Subgoal) => (owner.deadline < today ? owner.deadline : today);

  const saveState: ReadingSheetSaveProps = record.isPending
    ? { saving: true, savingReason: t('detail.sheet.saving') }
    : {};
  const close = () => {
    setAdding(undefined);
    setErrors(undefined);
    setBanner(undefined);
  };
  const save = (metric: GoalMetric, reading: { localDate: string; value: number; note: string }) =>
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
        (error: unknown) => {
          if (isApiError(error) && error.code === 'validation_error') {
            const first = (field: string) => error.fieldErrors[field]?.[0]?.message;
            setErrors({ date: first('local_date'), value: first('value'), note: first('note') });
            return;
          }
          setBanner(
            isApiError(error) && error.code === 'goal_not_open'
              ? t('detail.metric.closedReason')
              : describeError(error),
          );
        },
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
                  const add = !outcome
                    ? {}
                    : !open
                      ? {}
                      : !online
                        ? {
                            addValueLabel: t('detail.metric.add'),
                            onAddValue: () => undefined,
                            addDisabled: true as const,
                            addDisabledReason: t('detail.offlineReason'),
                          }
                        : {
                            addValueLabel: t('detail.metric.add'),
                            onAddValue: () => setAdding({ metric, owner }),
                          };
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
        <ReadingSheet
          open
          title={t('detail.sheet.title', { metric: adding.metric.title })}
          description={t('detail.sheet.description', {
            minimum: adding.metric.minimum,
            target: adding.metric.target,
          })}
          locale={locale}
          today={today}
          firstDay={adding.owner.first_day}
          deadline={adding.owner.deadline}
          {...(adding.metric.current_value === null
            ? {}
            : { defaultValue: adding.metric.current_value })}
          saveLabel={t('detail.sheet.save')}
          cancelLabel={t('detail.sheet.cancel')}
          closeLabel={t('detail.sheet.close')}
          {...saveState}
          {...(errors ? { errors } : {})}
          {...(banner
            ? {
                banner: (
                  <Banner
                    tone="error"
                    title={t('form.failedTitle')}
                    dismissLabel={t('dismiss')}
                    action={null}
                  >
                    {banner}
                  </Banner>
                ),
              }
            : {})}
          valueField={{
            label: t('detail.sheet.value'),
            helper: t('detail.sheet.valueHelper', {
              unit: unitOf(adding.metric) ?? t(`form.units.${adding.metric.unit}`).toLowerCase(),
            }),
            placeholder: t('detail.sheet.valuePlaceholder'),
            unit: unitOf(adding.metric) ?? (adding.metric.unit === 'percent' ? '%' : ''),
            ...(adding.metric.unit === 'percent' ? { max: 100 } : {}),
            errorMessages: {
              valueMissing: t('detail.sheet.valueMissing'),
              badInput: t('detail.sheet.valueBad'),
              rangeUnderflow: t('detail.sheet.valueLow'),
              rangeOverflow: t('detail.sheet.valueHigh'),
            },
          }}
          dateField={{
            label: t('detail.sheet.date'),
            helper: t('detail.sheet.dateHelper'),
            placeholder: t('detail.sheet.datePlaceholder'),
            calendar: {
              labels: t('habitForm:create.calendar', { returnObjects: true }) as never,
              weekStartDay,
            },
            ...(() => {
              const range = t('detail.sheet.dateRange', {
                from: formatLocalDate(adding.owner.first_day, locale, {
                  day: 'numeric',
                  month: 'short',
                }),
                to: formatLocalDate(lastDay(adding.owner), locale, {
                  day: 'numeric',
                  month: 'short',
                }),
              });
              return {
                outOfRangeReason: range,
                errorMessages: { valueMissing: range, rangeUnderflow: range, rangeOverflow: range },
              };
            })(),
          }}
          noteField={{
            label: t('detail.sheet.note'),
            helper: t('detail.sheet.noteHelper'),
            placeholder: t('detail.sheet.notePlaceholder'),
            counterLabel: (count, max) => t('form.counter', { count, max }),
          }}
          onClose={close}
          onSave={(reading) => save(adding.metric, reading)}
        />
      ) : null}
    </Stack>
  );
}
