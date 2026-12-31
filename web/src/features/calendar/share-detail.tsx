import { ListRow, ListSection, Stack, Text } from '@mikairo/ui';
import type { TFunction } from 'i18next';
import {
  countDay,
  countPeriod,
  type Counts,
  dayResultOf,
  type LineDay,
  occurring,
  percentOf,
  type PeriodLine,
  shareOfDay,
  shareOfPeriod,
} from '@/features/calendar/period-model';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';
import { dayStatusLabelKey } from '@/shared/lib/day-status';
import { formatPercent } from '@/shared/lib/format';
import { dayMark } from '@/shared/lib/status-control';

interface Row {
  id: string;
  title: string;
  value: string;
}

interface ShareOf {
  t: TFunction<['week', 'common', 'calendar', 'today']>;
  locale: string;
  today: LocalDate;
  /** Left out for the share of the whole week. */
  date: LocalDate | undefined;
  /** Whose share it is, such as an area; left out for every habit of the table. */
  name: string | undefined;
  lines: readonly PeriodLine[];
}

/** The habits of a day by how they count in it (R3, R4), only the groups that have some. */
function dayGroups({ t, today, lines }: ShareOf, date: LocalDate): [string, Row[]][] {
  const rows = occurring(lines).flatMap(({ habit, days }) =>
    days.flatMap((day) => {
      if (day.date !== date) return [];
      const result = dayResultOf(day);
      // Logged on a day that is not one of the habit: it is there, and counts for nothing.
      if (result === null && !day.value) return [];
      return [{ result, row: { id: habit.id, title: habit.title, value: textOf(day, result) } }];
    }),
  );
  function textOf(day: LineDay, result: ReturnType<typeof dayResultOf>) {
    if (result === null) return t('calendar:share.outside');
    const { labelKey } = dayMark(
      { ...day, total_value: day.value ?? 0, times_result: day.timesResult },
      today,
    );
    return t(`common:${labelKey}`);
  }
  const of = (...results: ReturnType<typeof dayResultOf>[]) =>
    rows.filter(({ result }) => results.includes(result)).map(({ row }) => row);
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
        .map(({ line: { habit } }) => ({ id: habit.id, title: habit.title, value: '' })),
    ],
  ];
}

/**
 * What a share of the heat map is made of: its counts and the habits behind them. Nothing for a
 * share still to come, or for a free day no habit falls on.
 */
export function shareDetail(of: ShareOf) {
  const { t, locale, today, date, name, lines } = of;
  const share = date ? shareOfDay(occurring(lines), date, today) : shareOfPeriod(lines, today);
  if (share === null || share === 'open') return undefined;
  const counts: Counts = date ? countDay(occurring(lines), date) : countPeriod(lines);
  const percent = percentOf(counts);
  const title = date
    ? t('calendar:share.day', {
        name: name ?? t('calendar:table.dayTotal'),
        day: formatLocalDate(date, locale, { weekday: 'long', day: 'numeric' }).replace(',', ''),
      })
    : name
      ? t('calendar:share.week', { name })
      : t('calendar:share.weekTotal');
  // With nothing closed the share is a word, or the 0 % of what is still open.
  const word = t(`common:${share === 'free' ? dayStatusLabelKey.empty : 'status.pending'}`);
  const groups = (date ? dayGroups(of, date) : totalGroups(of)).filter(
    ([, rows]) => rows.length > 0,
  );
  if (groups.length === 0) return undefined;
  return {
    // The table adds the figure, a percentage or a word, to the name of the button.
    label:
      percent === null
        ? title
        : t('calendar:share.label', { title, result: t('calendar:share.result', { ...counts }) }),
    content: (
      <Stack gap={3}>
        <Stack gap={1}>
          <Text as="h2" variant="title">
            {title}
          </Text>
          <Text as="p" tone="muted">
            {percent === null
              ? word
              : t('calendar:guide.result', {
                  ...counts,
                  percent: formatPercent(percent / 100, locale),
                })}
          </Text>
        </Stack>
        {groups.map(([heading, rows]) => (
          <ListSection key={heading} headingLevel="h3" title={heading}>
            {rows.map(({ id, title: habit, value }) => (
              <ListRow as="li" divider key={id} title={habit} {...(value ? { value } : {})} />
            ))}
          </ListSection>
        ))}
      </Stack>
    ),
  };
}
