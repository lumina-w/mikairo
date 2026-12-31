import type { TFunction } from 'i18next';
import {
  countDay,
  countPeriod,
  dayResultOf,
  occurring,
  percentOf,
  type PeriodLine,
  shareOfDay,
  shareOfPeriod,
} from '@/features/calendar/period-model';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';
import { formatPercent } from '@/shared/lib/format';

/** A percentage of the week: the one of a day, or of the whole week without `date`. */
export interface ShareTarget {
  date: LocalDate | undefined;
  /** Whose share it is, such as an area; left out for every habit of the table. */
  name: string | undefined;
  lines: readonly PeriodLine[];
}

export interface ShareOf extends ShareTarget {
  t: TFunction<['week', 'common', 'calendar', 'today']>;
  locale: string;
  today: LocalDate;
}

/** The words of a share: its title, its figures and what they mean. Nothing for a blank one. */
export function shareText({ t, locale, today, date, name, lines }: ShareOf) {
  const shown = occurring(lines);
  const share = date ? shareOfDay(shown, date, today) : shareOfPeriod(lines);
  if (typeof share !== 'number') return undefined;
  const counts = date ? countDay(shown, date) : countPeriod(lines);
  const title = date
    ? t('calendar:share.day', {
        name: name ?? t('calendar:table.dayTotal'),
        day: formatLocalDate(date, locale, { weekday: 'long', day: 'numeric' }).replace(',', ''),
      })
    : name
      ? t('calendar:share.week', { name })
      : t('calendar:share.weekTotal');
  // A day with a share is over; the total of a week still running can change.
  const running =
    !date && shown.some(({ days }) => days.some((day) => dayResultOf(day) === 'open'));
  const provisional = running ? t('calendar:share.hint.weekOpen') : undefined;
  return {
    title,
    // The table adds the percentage to the name of the button.
    label: t('calendar:share.label', { title, result: t('calendar:share.result', { ...counts }) }),
    hint: [
      t('calendar:share.hint.result', { ...counts }),
      ...(provisional ? [provisional] : []),
    ].join(' '),
    figure: t('calendar:guide.result', {
      ...counts,
      percent: formatPercent((percentOf(counts) ?? 0) / 100, locale),
    }),
    provisional,
  };
}
