import { ListRow, MetricRow, ReadingRow, Stack, Text, toast } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarCheck, Repeat } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { metricFormat, useUnitLabel } from '@/features/goals/goal-metric-format';
import { ObjectiveSavings } from '@/features/savings/objective-savings';
import { useSavings } from '@/features/savings/use-savings';
import { isOpen } from '@/features/vision/objective-status';
import {
  type Objective,
  useDeleteObjectiveReading,
  useObjectiveReadings,
} from '@/features/vision/use-vision';
import { useVisionError } from '@/features/vision/vision-error';
import { unitScale, useVisionText } from '@/features/vision/vision-format';
import type { LocalDate, WeekStartDay } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/**
 * How far a measured objective has come: its value between the start and the target, and the values
 * recorded by hand, one per day, unless a habit or its savings plans count them. They are recorded
 * in Today (flow 27, decision 9); here a mistaken one can be taken out, online.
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
  const remove = useDeleteObjectiveReading();
  const source = useLiveQuery(() => (habit ? db.habits.get(habit) : undefined), [habit]);
  if (!unit || minimum === null || target === null) return null;

  const locale = i18n.language;
  const measure = { unit, currency: objective.currency };
  const numberFormat = metricFormat(measure);
  const scale = unitScale(measure);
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
  const editable = online && isOpen(objective.status);
  // Today asks for it while it is open and nothing else counts it.
  const inToday = isOpen(objective.status) && !habit && !saved && today >= objective.first_day;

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
        start={start / scale}
        minimum={minimum / scale}
        target={target / scale}
        value={value / scale}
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
        closed={!isOpen(objective.status)}
      />
      {inToday ? (
        <ListRow
          icon={CalendarCheck}
          title={t('values.record')}
          description={t('values.recordIn')}
          control="chevron"
          asChild
        >
          <Link to="/today" />
        </ListRow>
      ) : null}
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
              value: reading.value / scale,
              unit: unitOf(measure),
              numberFormat,
              ...(reading.note ? { note: reading.note } : {}),
            };
            return editable ? (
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
    </Stack>
  );
}
