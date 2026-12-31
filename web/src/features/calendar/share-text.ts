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

/** Why a percentage can still change, or why its 0 % is no result; nothing for a final one. */
function provisionalText({ t, today, date, lines }: ShareOf) {
  const days = occurring(lines).flatMap((line) =>
    line.days.filter((day) => date === undefined || day.date === date),
  );
  const results = days.map(dayResultOf);
  const closed = (date ? countDay(occurring(lines), date) : countPeriod(lines)).closed;
  const open = results.filter((result) => result === 'open').length;
  if (date === undefined) {
    if (closed === 0) return t('calendar:share.hint.weekEmpty');
    return open > 0 ? t('calendar:share.hint.weekOpen') : undefined;
  }
  if (closed > 0) return open > 0 ? t('calendar:share.hint.partial', { count: open }) : undefined;
  if (date > today) return t('calendar:share.hint.toCome');
  if (open === 0) return t('calendar:share.hint.nothingDue');
  return t(
    days.some((day) => day.value && dayResultOf(day) === 'open')
      ? 'calendar:share.hint.inProgress'
      : 'calendar:share.hint.noLogs',
  );
}

/** The words of a share: its title, its figures and what they mean. Nothing without a habit. */
export function shareText(of: ShareOf) {
  const { t, locale, today, date, name, lines } = of;
  const share = date ? shareOfDay(occurring(lines), date, today) : shareOfPeriod(lines, today);
  if (share === null) return undefined;
  const counts = date ? countDay(occurring(lines), date) : countPeriod(lines);
  const percent = formatPercent((percentOf(counts) ?? 0) / 100, locale);
  const title = date
    ? t('calendar:share.day', {
        name: name ?? t('calendar:table.dayTotal'),
        day: formatLocalDate(date, locale, { weekday: 'long', day: 'numeric' }).replace(',', ''),
      })
    : name
      ? t('calendar:share.week', { name })
      : t('calendar:share.weekTotal');
  const result = counts.closed > 0 ? t('calendar:share.result', { ...counts }) : undefined;
  const provisional = provisionalText(of);
  return {
    title,
    // The table adds the percentage to the name of the button.
    label: result ? t('calendar:share.label', { title, result }) : title,
    hint: [
      ...(result ? [t('calendar:share.hint.result', { ...counts })] : []),
      ...(provisional ? [provisional] : []),
    ].join(' '),
    figure: result ? t('calendar:guide.result', { ...counts, percent }) : percent,
    provisional,
  };
}
