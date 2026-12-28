import { ListRow, MetricRow, ReadingRow, Stack, Text, toast } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { Repeat } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { metricFormat, useUnitLabel } from '@/features/goals/goal-metric-format';
import { ValueSheet } from '@/features/goals/value-sheet';
import { ObjectiveSavings } from '@/features/savings/objective-savings';
import { useSavings } from '@/features/savings/use-savings';
import {
  type Objective,
  useDeleteObjectiveReading,
  useObjectiveReadings,
  useRecordObjectiveReading,
} from '@/features/vision/use-vision';
import { useVisionError } from '@/features/vision/vision-error';
import { useVisionText } from '@/features/vision/vision-format';
import type { LocalDate, WeekStartDay } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';
import { isOpen } from '@/features/vision/objective-status';

/**
 * How far a measured objective has come: its value between the start and the target, and the values
 * recorded by hand, one per day, unless a habit or its savings plans count them. Values are recorded
 * online only (R30).
 */
export function ObjectiveValues({
  objective,
  today,
  weekStartDay,
  online,
}: {
  objective: Objective;
  today: LocalDate;
  weekStartDay: WeekStartDay;
  online: boolean;
}) {
  const { t, i18n } = useTranslation(['vision', 'goals']);
  const { amount, percent } = useVisionText();
  const explain = useVisionError();
  const unitOf = useUnitLabel();
  const { habit, minimum, target, unit } = objective;
  // Money that goes up can be saved with a plan, which then gives the value (flow 24).
  const saves = unit === 'money' && objective.direction !== 'down' && !habit;
  const saved = saves && objective.savings_plans > 0;
  const clock = { today, weekStartDay };
  const savings = useSavings(objective.id, clock, online, saved);
  const readings = useObjectiveReadings(objective.id, online && !habit && !saved && unit !== null);
  const record = useRecordObjectiveReading();
  const remove = useDeleteObjectiveReading();
  const [adding, setAdding] = useState(false);
  const source = useLiveQuery(() => (habit ? db.habits.get(habit) : undefined), [habit]);
  if (!unit || minimum === null || target === null) return null;

  const locale = i18n.language;
  const measure = { unit, currency: objective.currency };
  const numberFormat = metricFormat(measure);
  const start = objective.start_value ?? 0;
  const value =
    saved && savings.data
      ? savings.data.plans.reduce((sum, plan) => sum + plan.saved, 0)
      : (objective.current_value ?? start);
  // What the plans have is known here before the server works out the objective again.
  const progress = saved
    ? Math.min(100, Math.max(0, ((value - start) / (target - start)) * 100))
    : objective.progress_pct;
  const up = objective.direction !== 'down';
  const reaches = (mark: number) => (up ? value >= mark : value <= mark);
  // Nothing to record before the year starts, after the end or while something else counts it.
  const recordable =
    online && isOpen(objective.status) && !habit && !saved && today >= objective.first_day;

  const add = recordable
    ? {
        addValueLabel: t('goals:detail.metric.add'),
        onAddValue: () => {
          record.reset();
          setAdding(true);
        },
      }
    : {};

  return (
    <Stack as="section" gap={4} aria-labelledby="objective-values">
      <Text as="h2" id="objective-values" variant="heading3">
        {t('values.title')}
      </Text>
      <MetricRow
        title={t('values.current')}
        locale={locale}
        unit={unitOf(measure)}
        numberFormat={numberFormat}
        start={start}
        minimum={minimum}
        target={target}
        value={value}
        progress={progress}
        progressText={t('values.progress', {
          value: amount(objective, value),
          progress: percent(progress),
          target: amount(objective, target),
        })}
        labels={{
          start: t('goals:form.start'),
          minimum: t('goals:form.minimum'),
          target: t('goals:form.target'),
        }}
        {...(reaches(target)
          ? { reached: 'target' as const, reachedLabel: t('goals:detail.metric.reachedTarget') }
          : reaches(minimum)
            ? { reached: 'minimum' as const, reachedLabel: t('goals:detail.metric.reachedMinimum') }
            : { reached: 'none' as const })}
        {...add}
        closed={!isOpen(objective.status)}
      />
      {habit ? (
        <ListRow
          icon={Repeat}
          title={source?.title ?? t('checkpoint.habit')}
          description={t('values.fromHabit')}
          control="chevron"
          asChild
        >
          <Link to={`/habits/${habit}`} />
        </ListRow>
      ) : !saved && readings.data && readings.data.length > 0 ? (
        <Stack as="ul" gap={1} aria-label={t('values.history')}>
          {readings.data.map((reading, index) => {
            const deleting = remove.isPending && remove.variables === reading.id;
            const common = {
              as: 'li' as const,
              divider: index > 0,
              date: reading.local_date,
              locale,
              value: reading.value,
              unit: unitOf(measure),
              numberFormat,
              ...(reading.note ? { note: reading.note } : {}),
            };
            return recordable ? (
              <ReadingRow
                key={reading.id}
                {...common}
                deleteLabel={(date) => t('goals:detail.metric.delete', { date })}
                onDelete={() =>
                  remove.mutate(reading.id, {
                    onSuccess: () => toast(t('goals:detail.sheet.deleted')),
                    onError: (error) => toast(explain(error)),
                  })
                }
                {...(deleting
                  ? {
                      deleting: true as const,
                      deletingReason: t('goals:detail.metric.deleting'),
                    }
                  : { deleting: false as const })}
              />
            ) : (
              <ReadingRow key={reading.id} {...common} />
            );
          })}
        </Stack>
      ) : null}
      {saves ? (
        <ObjectiveSavings
          objective={objective}
          list={savings.data}
          failed={Boolean(savings.error)}
          clock={clock}
          online={online}
        />
      ) : null}
      {adding ? (
        <ValueSheet
          of={{
            ...measure,
            title: objective.title,
            minimum,
            target,
            current_value: objective.current_value,
            first_day: objective.first_day,
            deadline: objective.deadline,
          }}
          today={today}
          weekStartDay={weekStartDay}
          saving={record.isPending}
          problem={record.error ? explain(record.error) : undefined}
          onClose={() => setAdding(false)}
          onSave={(given) =>
            record.mutate(
              {
                id: objective.id,
                body: {
                  local_date: given.localDate,
                  value: given.value,
                  note: given.note || null,
                },
              },
              {
                onSuccess: () => {
                  setAdding(false);
                  toast(t('goals:detail.sheet.saved'), { tone: 'success' });
                },
              },
            )
          }
        />
      ) : null}
    </Stack>
  );
}
