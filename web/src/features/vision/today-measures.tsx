import { Button, ListRow, toast } from '@mikairo/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Ruler } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAreaName } from '@/features/categories/use-area-name';
import { ValueSheet } from '@/features/goals/value-sheet';
import { TodayGroupedSection } from '@/features/today/today-section';
import type { Today } from '@/features/today/use-today';
import {
  recordMeasureLocally,
  type TodayMeasure,
  withReading,
} from '@/features/vision/measure-writes';
import { countRecorded, groupTodayMeasures } from '@/features/vision/today-measure-groups';
import { useVisionText } from '@/features/vision/vision-format';
import { queryKeys } from '@/shared/api/query-keys';
import { formatLocalDate, type LocalDate, type WeekRule, weekStartDayOn } from '@/shared/lib/dates';
import { areaColor } from '@/shared/lib/life-areas';

/**
 * The objectives whose value nobody counts, such as a weight (flow 27, decision 9), by
 * area, which opens and closes. The title counts the ones that already have a value this week.
 */
export function TodayMeasures({
  measures,
  today,
  weekRule,
}: {
  measures: readonly TodayMeasure[];
  today: LocalDate;
  weekRule: WeekRule;
}) {
  const { t, i18n } = useTranslation(['vision', 'goals']);
  const { amount } = useVisionText();
  const areaName = useAreaName();
  const client = useQueryClient();
  const [recording, setRecording] = useState<TodayMeasure>();
  if (measures.length === 0) return null;
  const week = { today, weekRule };
  const measure = (row: TodayMeasure) => (
    <ListRow
      key={row.objective}
      as="li"
      icon={Ruler}
      title={row.title}
      description={t(row.last_date ? 'measures.last' : 'measures.none', {
        value: amount(row, row.value),
        target: amount(row, row.target),
        date: row.last_date
          ? formatLocalDate(row.last_date, i18n.language, { day: 'numeric', month: 'long' })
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
  );
  return (
    <>
      <TodayGroupedSection
        id="measures"
        day={today}
        title={t('measures.title')}
        progress={t('measures.progress', countRecorded(measures, week))}
        gap={1}
        groups={groupTodayMeasures(measures, { week, areaName, locale: i18n.language }).map(
          ({ key, name, done, total, measures: items }) => ({
            key,
            ...(name ? { label: name } : {}),
            color: areaColor[key] ?? 'slate',
            done,
            total,
            subgroups: [{ key: 'all', items: items.map(measure) }],
          }),
        )}
      />
      {recording ? (
        <ValueSheet
          of={{
            ...recording,
            current_value: recording.value,
            deadline: today,
          }}
          about={t('measures.about', { target: amount(recording, recording.target) })}
          today={today}
          weekStartDay={weekStartDayOn(today, weekRule)}
          saving={false}
          problem={undefined}
          onClose={() => setRecording(undefined)}
          onSave={({ localDate, value, note }) =>
            void recordMeasureLocally({
              objective: recording.objective,
              local_date: localDate,
              value,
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
