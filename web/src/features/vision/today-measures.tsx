import { Button, Disclosure, ListRow, Stack, toast } from '@mikairo/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Ruler } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ValueSheet } from '@/features/goals/value-sheet';
import type { Today } from '@/features/today/use-today';
import {
  recordMeasureLocally,
  type TodayMeasure,
  withReading,
} from '@/features/vision/measure-writes';
import { unitScale, useVisionText } from '@/features/vision/vision-format';
import { queryKeys } from '@/shared/api/query-keys';
import {
  formatLocalDate,
  type LocalDate,
  type WeekStartDay,
  weekStartFor,
} from '@/shared/lib/dates';

/**
 * The objectives whose value nobody counts, such as a weight (flow 27, decision 9). The group is
 * closed; on the first day of the week it opens by itself while one has no value this week.
 */
export function TodayMeasures({
  measures,
  today,
  weekStartDay,
}: {
  measures: readonly TodayMeasure[];
  today: LocalDate;
  weekStartDay: WeekStartDay;
}) {
  const { t, i18n } = useTranslation(['vision', 'goals']);
  const { amount } = useVisionText();
  const client = useQueryClient();
  const [recording, setRecording] = useState<TodayMeasure>();
  if (measures.length === 0) return null;
  const starts = weekStartFor(today, weekStartDay) === today;
  const waiting = measures.some((row) => row.last_date === null || row.last_date < today);
  return (
    <>
      <Disclosure
        label={t('measures.title')}
        headingLevel={2}
        count={measures.length}
        locale={i18n.language}
        defaultOpen={starts && waiting}
      >
        <Stack as="ul" gap={1}>
          {measures.map((row) => (
            <ListRow
              key={row.objective}
              as="li"
              divider
              icon={Ruler}
              title={row.title}
              description={t(row.last_date ? 'measures.last' : 'measures.none', {
                value: amount(row, row.value),
                target: amount(row, row.target),
                date: row.last_date
                  ? formatLocalDate(row.last_date, i18n.language, {
                      day: 'numeric',
                      month: 'long',
                    })
                  : '',
              })}
              control="button"
              action={
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  icon={Plus}
                  aria-label={t('measures.recordNamed', { title: row.title })}
                  onClick={() => setRecording(row)}
                >
                  {t('measures.record')}
                </Button>
              }
            />
          ))}
        </Stack>
      </Disclosure>
      {recording ? (
        <ValueSheet
          of={{
            ...recording,
            current_value: recording.value / unitScale(recording),
            deadline: today,
          }}
          about={t('measures.about', { target: amount(recording, recording.target) })}
          today={today}
          weekStartDay={weekStartDay}
          saving={false}
          problem={undefined}
          onClose={() => setRecording(undefined)}
          onSave={({ localDate, value, note }) =>
            void recordMeasureLocally({
              objective: recording.objective,
              local_date: localDate,
              value: value * unitScale(recording),
              note,
            }).then((reading) => {
              client.setQueriesData<Today>({ queryKey: queryKeys.views.todays() }, (view) =>
                view ? { ...view, measures: withReading(view.measures, reading) } : view,
              );
              setRecording(undefined);
              toast(t('goals:detail.sheet.saved'), { tone: 'success' });
            })
          }
        />
      ) : null}
    </>
  );
}
