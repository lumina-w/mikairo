import { Button, type ButtonDisabledProps, ListRow, toast } from '@mikairo/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Ruler } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useAreaName } from '@/features/categories/use-area-name';
import { ValueSheet } from '@/features/goals/value-sheet';
import type { DayOnScreen } from '@/features/today/today-habit-progress';
import { TodayGroupedSection } from '@/features/today/today-section';
import type { Today } from '@/features/today/use-today';
import { MeasureDetailDialog } from '@/features/vision/measure-detail-dialog';
import {
  recordMeasureLocally,
  type TodayMeasure,
  withReading,
} from '@/features/vision/measure-writes';
import { countRecorded, groupTodayMeasures } from '@/features/vision/today-measure-groups';
import { visionAreaPath } from '@/features/vision/vision-area-path';
import { useVisionText } from '@/features/vision/vision-format';
import { queryKeys } from '@/shared/api/query-keys';
import { formatLocalDate, type LocalDate, type WeekRule, weekStartDayOn } from '@/shared/lib/dates';
import { areaColor } from '@/shared/lib/life-areas';

/** The colour of an area, for the dot of its group. */
const areaDot = (key: string) => (areaColor[key] ? { color: areaColor[key] } : {});

/**
 * The objectives whose value nobody counts, such as a weight (flow 27, decision 9), by
 * area, which opens and closes. The title of the section counts the ones that already have a value
 * this week, and the title of each one opens its detail over the page.
 */
export function TodayMeasures({
  measures,
  today,
  weekRule,
  when = 'today',
}: {
  measures: readonly TodayMeasure[];
  today: LocalDate;
  weekRule: WeekRule;
  /** Only today takes values; on another day the button shows disabled, with the reason (R1). */
  when?: DayOnScreen;
}) {
  const { t, i18n } = useTranslation(['vision', 'goals', 'today']);
  const { amount } = useVisionText();
  const areaName = useAreaName();
  const client = useQueryClient();
  const [recording, setRecording] = useState<TodayMeasure>();
  const [openId, setOpenId] = useState<string>();
  if (measures.length === 0) return null;
  const detail = measures.find(({ objective }) => objective === openId);
  const week = { today, weekRule };
  const closedReason = when === 'today' ? undefined : t(`today:otherDay.${when}`);
  const gate: ButtonDisabledProps = closedReason
    ? { disabled: true, disabledReason: closedReason }
    : {};
  const measure = (row: TodayMeasure) => (
    <ListRow
      key={row.objective}
      as="li"
      icon={Ruler}
      title={row.title}
      onTitleClick={() => setOpenId(row.objective)}
      titleHint={t('today:detail.open')}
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
          {...gate}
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
            ...(name
              ? { label: name, link: <Link to={visionAreaPath(key)} />, ...areaDot(key) }
              : {}),
            done,
            total,
            subgroups: [{ key: 'all', items: items.map(measure) }],
          }),
        )}
      />
      {detail ? (
        <MeasureDetailDialog
          measure={detail}
          today={today}
          closedReason={closedReason}
          onRecord={() => setRecording(detail)}
          onClose={() => setOpenId(undefined)}
        />
      ) : null}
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
