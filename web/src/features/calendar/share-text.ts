import type { TFunction } from 'i18next';
import {
  countPeriod,
  dayResultOf,
  occurring,
  percentOf,
  type PeriodLine,
  shareOfPeriod,
  weekShareOfDay,
} from '@/features/calendar/period-model';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';
import { formatPercent } from '@/shared/lib/format';

/** A percentage of a day, or of the whole week or month without `date`. */
export interface ShareTarget {
  date: LocalDate | undefined;
  /** Whose share it is, such as an area; left out for every habit of the table. */
  name: string | undefined;
  lines: readonly PeriodLine[];
  /** The title of a total that is not the one of the Week tab, such as the one of the month. */
  title?: string;
  /** How that total is worked out, in its detail. */
  how?: string;
}

export interface ShareOf extends ShareTarget {
  t: TFunction<['week', 'common', 'calendar', 'today']>;
  locale: string;
  today: LocalDate;
}

/**
 * The words of a share: its title, its figures and what they mean. A day always has them; a total
 * with no result yet has none.
 */
export function shareText({ t, locale, today, date, name, lines, title: own }: ShareOf) {
  const shown = occurring(lines);
  const day = date ? weekShareOfDay(shown, date, today) : undefined;
  if (!day && typeof shareOfPeriod(lines) !== 'number') return undefined;
  const counts = day?.counts ?? countPeriod(lines);
  const percent = formatPercent((percentOf(counts) ?? 0) / 100, locale);
  const title = date
    ? t('calendar:share.day', {
        name: name ?? t('calendar:table.dayTotal'),
        day: formatLocalDate(date, locale, { weekday: 'long', day: 'numeric' }).replace(',', ''),
      })
    : (own ?? (name ? t('calendar:share.week', { name }) : t('calendar:share.weekTotal')));
  // The total of a week or a month still running can change.
  const running =
    !date && shown.some(({ days }) => days.some((item) => dayResultOf(item) === 'open'));
  const provisional = running
    ? t('calendar:share.hint.weekOpen')
    : day?.reason
      ? t(`calendar:share.hint.${date === today && day.reason === 'open' ? 'today' : day.reason}`)
      : undefined;
  // With nothing due there is no "0 of 0": it says why.
  const nothing = day?.reason && counts.closed === 0 ? day.reason : undefined;
  return {
    title,
    // The table adds the percentage to the name of the button.
    label: t('calendar:share.label', {
      title,
      result: nothing
        ? t(`calendar:share.blank.${nothing}`)
        : t('calendar:share.result', { ...counts }),
    }),
    hint: [
      ...(nothing ? [] : [t('calendar:share.hint.result', { ...counts })]),
      ...(provisional ? [provisional] : []),
    ].join(' '),
    figure: nothing ? percent : t('calendar:share.figure', { ...counts, percent }),
    provisional,
  };
}
