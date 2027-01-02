import { WeekTable, type WeekTableGroup } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MonthGuide } from '@/features/calendar/calculation-guide';
import type { OpenHabit } from '@/features/calendar/calendar-habit-detail';
import {
  type CalendarMonth,
  type Kind,
  linesInWeek,
  occurring,
  type PeriodLine,
  type Share,
  shareOfDay,
  shareOfPeriod,
  weeksOfMonth,
} from '@/features/calendar/period-model';
import { TotalDialog } from '@/features/calendar/share-detail';
import { type ShareTarget, shareText } from '@/features/calendar/share-text';
import type { CalendarChoices } from '@/features/calendar/use-calendar-choices';
import type { CalendarFilters } from '@/features/calendar/use-calendar-filters';
import { useWeekRows } from '@/features/calendar/use-week-rows';
import type { OrganizedGroup } from '@/features/today/organize/organize';
import {
  formatLocalDate,
  type LocalDate,
  weekInfo,
  weekRangeParts,
  type WeekRule,
  weekStartDayOn,
} from '@/shared/lib/dates';

/** The habits of a week under their outer level only, such as the area without its categories. */
function outerGroups(groups: readonly OrganizedGroup<PeriodLine>[]) {
  const merged = new Map<string, OrganizedGroup<PeriodLine>>();
  for (const { key: inner, levels, items } of groups) {
    const key = levels[0]?.key ?? inner;
    const before = merged.get(key)?.items ?? [];
    merged.set(key, { key, levels: levels.slice(0, 1), items: [...before, ...items] });
  }
  return [...merged.values()];
}

/**
 * The month as a list: the table of the week with a group per week, which opens on its habits by
 * area. A day outside the month is empty and counts nowhere, so a week cut by the month says so: its
 * total may differ from the one of the Week tab. The days are blank by the rule of the grid.
 */
export function MonthList({
  data,
  kind,
  lines,
  every,
  filters,
  choices,
  today,
  weekRule,
  onSelectDay,
  onOpenHabit,
}: {
  data: CalendarMonth;
  kind: Kind;
  /** The lines of the kind the filters let in. */
  lines: readonly PeriodLine[];
  /** All the lines of the kind, for the second total while a filter is on. */
  every: readonly PeriodLine[];
  filters: CalendarFilters;
  choices: CalendarChoices;
  today: LocalDate;
  weekRule: WeekRule;
  onSelectDay: (date: LocalDate) => void;
  onOpenHabit: (habit: OpenHabit) => void;
}) {
  const { t, i18n } = useTranslation(['week', 'common', 'calendar', 'today']);
  const locale = i18n.language;
  const [openTotal, setOpenTotal] = useState<ShareTarget | null>(null);
  const rowOf = useWeekRows({ today, onOpenHabit });
  const startDay = weekStartDayOn(today, weekRule);
  const weeks = weeksOfMonth(data, startDay);
  const shown = occurring(lines);
  const hidden = lines.length - shown.length;
  const lastDay = weekInfo(today, weekRule).end;
  const month = `${String(data.year)}-${String(data.month).padStart(2, '0')}-01`;
  const monthName = formatLocalDate(month, locale, { month: 'long' });
  const shareCell = (share: Share) =>
    typeof share === 'number' ? share : t(`calendar:share.blank.${share}`);

  const groups = weeks.map((week, index) => {
    const own = linesInWeek(lines, index);
    const inView = occurring(own);
    const last = week.dates.at(-1);
    // The name opens the habit today, or on the last day of a week that is over; on none to come.
    const nameDay =
      (week.dates[0] ?? today) > lastDay ? undefined : last && last < today ? last : today;
    return {
      key: week.start,
      label: [
        t('common:header.week', { number: week.number }),
        t('common:header.weekRange', weekRangeParts(week.start, week.end, locale)),
      ].join(' · '),
      progress: [
        t('calendar:table.habits', { count: inView.length }),
        ...(week.split ? [t('calendar:month.split', { month: monthName })] : []),
      ].join(' · '),
      days: week.columns,
      dayPercents: week.columns.map((date) => date && shareCell(shareOfDay(shown, date, today))),
      totalPercent: shareCell(shareOfPeriod(own)),
      subgroups: outerGroups(filters.organized(inView)).map(({ key, levels: [level], items }) => ({
        key,
        ...(level?.link
          ? { heading: { label: level.label, link: level.link } }
          : level
            ? { label: level.label }
            : {}),
        rows: items.map((line) => rowOf(line, week.columns, nameDay)),
      })),
    } satisfies WeekTableGroup;
  });

  /** What is behind the total of a week, or of the month without `group`. */
  const totalOf = (group: string | undefined, overall: boolean): ShareTarget => {
    const index = weeks.findIndex(({ start }) => start === group);
    const week = weeks[index];
    if (week)
      return {
        date: undefined,
        name: undefined,
        lines: linesInWeek(lines, index),
        title: t('calendar:month.weekTotal', { week: groups[index]?.label }),
        how: week.split
          ? t('calendar:month.howSplit', { month: monthName })
          : t('calendar:share.howWeek'),
      };
    const name = overall
      ? t('calendar:table.all')
      : filters.active
        ? t('calendar:table.filtered')
        : undefined;
    return {
      date: undefined,
      name: undefined,
      lines: overall ? every : lines,
      title: name ? t('calendar:month.totalOf', { name }) : t('calendar:month.total'),
      how: t('calendar:month.how'),
    };
  };

  return (
    <>
      <WeekTable
        title={t(`calendar:table.${kind}`)}
        description={t(`calendar:table.${kind}Description`)}
        caption={t('calendar:month.tableLabel')}
        info={{ label: t('calendar:guide.month.title'), content: <MonthGuide />, width: 'xl' }}
        groups={groups}
        openKeys={weeks.filter((week) => choices.isWeekOpen(week, today)).map(({ start }) => start)}
        onOpenChange={(keys, open) =>
          choices.setWeeksOpen(
            weeks.filter(({ start }) => keys.includes(start)),
            open,
          )
        }
        collapseAllLabel={t('today:sections.collapseAll')}
        expandAllLabel={t('today:sections.expandAll')}
        dayPercents={[]}
        totalPercent={shareCell(shareOfPeriod(lines))}
        {...(filters.active
          ? {
              overall: {
                label: t('calendar:table.all'),
                dayPercents: [],
                totalPercent: shareCell(shareOfPeriod(every)),
              },
            }
          : {})}
        shareInfo={({ date, group, overall = false }) => {
          // A day only takes the hint: its button opens the day.
          const share: ShareTarget = date
            ? { date, name: undefined, lines }
            : totalOf(group, overall);
          const text = shareText({ ...share, t, locale, today });
          return text && { ...text, onClick: () => setOpenTotal(share) };
        }}
        {...(hidden > 0 ? { note: t('calendar:month.hidden', { count: hidden }) } : {})}
        weekOf={weeks[0]?.start ?? month}
        weekStartDay={startDay}
        today={today}
        locale={locale}
        onSelectDay={onSelectDay}
        dayLabel={(date) =>
          t('calendar:table.openDay', {
            date: formatLocalDate(date, locale, { weekday: 'long', day: 'numeric', month: 'long' }),
          })
        }
        labels={{
          counter: (met, scheduled) => t('counter', { met, scheduled }),
          day: filters.active ? t('calendar:table.filtered') : t('calendar:month.total'),
          habit: t('habitColumn'),
          total: t('total'),
        }}
      />
      {openTotal ? (
        <TotalDialog share={openTotal} today={today} onClose={() => setOpenTotal(null)} />
      ) : null}
    </>
  );
}
