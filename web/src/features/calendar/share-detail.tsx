import { Dialog, ListRow, ListSection, Stack, Text } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { HabitMark } from '@/features/calendar/habit-mark';
import {
  countPeriod,
  type DayResult,
  dayResultOf,
  type LineDay,
  occurring,
} from '@/features/calendar/period-model';
import { type ShareOf, type ShareTarget, shareText } from '@/features/calendar/share-text';
import type { LocalDate } from '@/shared/lib/dates';
import { dayMark } from '@/shared/lib/status-control';

interface Row {
  id: string;
  title: string;
  /** The day, for the detail of one; its mark goes first. */
  day?: LineDay;
  result?: DayResult;
  value?: string;
}

/** Every habit of a day by how it counts in it (R3, R4), only the groups that have some. */
function dayGroups({ t, lines }: ShareOf, date: LocalDate): [string, Row[]][] {
  const rows = occurring(lines).flatMap(({ habit, days }) =>
    days
      .filter((day) => day.date === date)
      .map((day) => ({ id: habit.id, title: habit.title, day, result: dayResultOf(day) })),
  );
  const of = (...results: DayResult[]) => rows.filter(({ result }) => results.includes(result));
  return [
    [t('calendar:share.met'), of('met')],
    [t('calendar:share.missed'), of('missed')],
    [t('calendar:share.open'), of('open')],
    [t('calendar:share.notCounted'), of('free', null)],
  ];
}

/** The habits of the week with what each one met of what it had to, and the ones still to close. */
function totalGroups({ t, lines }: ShareOf): [string, Row[]][] {
  const rows = lines.map((line) => ({ line, counts: countPeriod([line]) }));
  return [
    [
      t('calendar:share.counted'),
      rows
        .filter(({ counts }) => counts.closed > 0)
        .map(({ line: { habit }, counts }) => ({
          id: habit.id,
          title: habit.title,
          value: t('calendar:share.result', { ...counts }),
        })),
    ],
    [
      t('calendar:share.waiting'),
      rows
        .filter(({ line, counts }) => line.occurs && counts.closed === 0)
        .map(({ line: { habit } }) => ({ id: habit.id, title: habit.title })),
    ],
  ];
}

/** The habits behind a percentage of the week: those of a day, of an area that day, or its total. */
export function ShareDialog({
  share,
  today,
  onClose,
}: {
  share: ShareTarget;
  today: LocalDate;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['week', 'common', 'calendar', 'today']);
  const of: ShareOf = { ...share, t, today, locale: i18n.language };
  const text = shareText(of);
  if (!text) return null;
  const groups = (share.date ? dayGroups(of, share.date) : totalGroups(of)).filter(
    ([, rows]) => rows.length > 0,
  );
  const rowOf = ({ id, title, day, result, value }: Row) => {
    if (!day)
      return <ListRow as="li" divider key={id} title={title} {...(value ? { value } : {})} />;
    const mark = dayMark(
      { ...day, total_value: day.value ?? 0, times_result: day.timesResult },
      today,
    );
    const status = t(`common:${mark.labelKey}`);
    // The words under the name say what the mark means.
    const words =
      result === null && day.value
        ? t('calendar:share.outside')
        : mark.type === 'free'
          ? t('week:legendFree')
          : status;
    return (
      <ListRow
        as="li"
        divider
        key={id}
        leading={<HabitMark mark={mark} label={status} />}
        title={title}
        description={words}
      />
    );
  };
  return (
    <Dialog open onClose={onClose} title={text.title} closeLabel={t('calendar:day.close')}>
      <Stack gap={3}>
        <Stack gap={1}>
          <Text as="p" variant="title">
            {text.figure}
          </Text>
          <Text as="p" tone="muted" variant="bodySm">
            {t(share.date ? 'calendar:share.how' : 'calendar:share.howWeek')}
          </Text>
          {text.provisional ? (
            <Text as="p" tone="muted">
              {text.provisional}
            </Text>
          ) : null}
        </Stack>
        {groups.map(([heading, rows]) => (
          <ListSection key={heading} headingLevel="h3" title={heading}>
            {rows.map(rowOf)}
          </ListSection>
        ))}
      </Stack>
    </Dialog>
  );
}
