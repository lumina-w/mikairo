import { toast } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type Goal,
  type GoalMetric,
  type Subgoal,
  useRecordReading,
} from '@/features/goals/use-goals';
import { type RecordedValue, ValueSheet } from '@/features/goals/value-sheet';
import { describeError } from '@/shared/api/describe-error';
import type { LocalDate, WeekStartDay } from '@/shared/lib/dates';

/** The sheet that records the value of a day of a metric, saved on the device first (flow 20). */
export function RecordValue({
  metric,
  owner,
  today,
  weekStartDay,
  onClose,
}: {
  metric: GoalMetric;
  /** The goal or the sub-goal of the metric, which says the days it takes. */
  owner: Goal | Subgoal;
  today: LocalDate;
  weekStartDay: WeekStartDay;
  onClose: () => void;
}) {
  const { t } = useTranslation('goals');
  const record = useRecordReading();
  const [problem, setProblem] = useState<string>();
  const save = (reading: RecordedValue) =>
    void record
      .mutateAsync({
        metricId: metric.id,
        body: { local_date: reading.localDate, value: reading.value, note: reading.note || null },
      })
      .then(
        () => {
          onClose();
          toast(t('detail.sheet.saved'), { tone: 'success' });
        },
        // The server checks the value when it syncs; a refusal lands in the sync report.
        (error: unknown) => setProblem(describeError(error)),
      );
  return (
    <ValueSheet
      of={{ ...metric, first_day: owner.first_day, deadline: owner.deadline }}
      today={today}
      weekStartDay={weekStartDay}
      saving={record.isPending}
      problem={problem}
      onClose={onClose}
      onSave={save}
    />
  );
}
