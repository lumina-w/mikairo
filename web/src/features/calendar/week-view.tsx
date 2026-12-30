import {
  PeriodNavigator,
  type PeriodNavigatorCurrentProps,
  Stack,
  Tabs,
  TabsActions,
  Text,
  WeekTable,
  type WeekTableCell,
  type WeekTableExample,
  type WeekTableGroup,
  type WeekTableRow,
} from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { PageLoader } from '@/app/layout/page-loader';
import { CalendarEmpty } from '@/features/calendar/calendar-empty';
import { CalendarHabitDetail, type OpenHabit } from '@/features/calendar/calendar-habit-detail';
import { DayDialog } from '@/features/calendar/day-detail';
import {
  countDays,
  type Kind,
  linesOfWeek,
  percentOf,
  type PeriodLine,
} from '@/features/calendar/period-model';
import { PeriodSummary, ReportLink, TrendCharts } from '@/features/calendar/period-insights';
import { useTrend } from '@/features/calendar/use-trend';
import type { CalendarChoices } from '@/features/calendar/use-calendar-choices';
import { ofKind, useCalendarFilters } from '@/features/calendar/use-calendar-filters';
import { useWeek } from '@/features/calendar/use-week';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { branchesOf, nameIn } from '@/features/habits/habit-list/habit-groups';
import type { OrganizedGroup } from '@/features/today/organize/organize';
import {
  addDaysLocal,
  formatLocalDate,
  isLocalDate,
  isoWeekday,
  type LocalDate,
  todayIn,
  weekInfo,
  weekRangeParts,
  weekRuleOf,
  weekStartFor,
} from '@/shared/lib/dates';
import type { Week } from '@/shared/lib/week-completion';
import { areaColor } from '@/shared/lib/life-areas';
import { dayStatusLabelKey } from '@/shared/lib/day-status';
import { dayMark } from '@/shared/lib/status-control';

const KINDS = ['build', 'quit'] as const;

/**
 * The Week tab of Calendar (artboards 4a to 4c): the summary, the habits to build and those to quit
 * in a tab each, grouped by area, and the trend of the last weeks. A mark opens the habit on its
 * day, a name opens it today and the header of a day opens the whole day; nothing is logged here.
 */
export function WeekView({
  isoWeek,
  choices,
}: {
  isoWeek: string | undefined;
  choices: CalendarChoices;
}) {
  const week = useWeek(isoWeek && isLocalDate(isoWeek) ? isoWeek : undefined);
  const tree = useLifeTree();
  // The areas group the table: drawn before them, its rows would move under a finger.
  if (week.isPending || tree.isLoading) return <PageLoader />;
  if (week.isError) throw week.error;
  return <LoadedWeek data={week.data} choices={choices} />;
}

function LoadedWeek({ data, choices }: { data: Week; choices: CalendarChoices }) {
  const { t, i18n } = useTranslation(['week', 'common', 'calendar', 'today']);
  const navigate = useNavigate();
  const me = useMe();
  const [openDay, setOpenDay] = useState<LocalDate | null>(null);
  const [openHabit, setOpenHabit] = useState<OpenHabit | null>(null);
  const locale = i18n.language;
  const today = todayIn(me.data?.timezone ?? 'UTC');
  const weekRule = weekRuleOf(me.data);
  const current = weekInfo(today, weekRule);
  const trend = useTrend('week', data.week.start).data;
  const branches = branchesOf(useLifeTree().data ?? []);
  const all = linesOfWeek(data);
  const filters = useCalendarFilters(all, choices, { organize: true });

  const { start, end } = data.week;
  const go = (date: string) => void navigate(`/calendar/week/${date}`);
  const long = t('common:weekdays.long', { returnObjects: true }) as string[];
  const currentProps: PeriodNavigatorCurrentProps =
    start === current.start
      ? {}
      : { currentLabel: t('backToCurrent'), onCurrent: () => void navigate('/calendar/week') };
  const isFuture = start > current.end;
  // The name opens the habit today, or on the last day of a week that is over.
  const nameDay = end < today ? end : today;
  const counters = new Map(data.habits.map(({ habit, counters: found }) => [habit.id, found]));
  const cells = new Map(data.habits.map(({ habit, cells: found }) => [habit.id, found]));

  const rowOf = ({ habit }: PeriodLine): WeekTableRow => {
    const open = (day: LocalDate) => () => setOpenHabit({ id: habit.id, title: habit.title, day });
    const branch = branches.get(habit.subcategory);
    return {
      id: habit.id,
      name: habit.title,
      ...(branch ? { detail: nameIn(branch.subcategory, locale) } : {}),
      ...(isFuture ? {} : { onSelect: open(nameDay) }),
      color: areaColor[habit.area] ?? 'slate',
      met: counters.get(habit.id)?.met_days ?? 0,
      scheduled: counters.get(habit.id)?.due_days ?? 0,
      cells: (cells.get(habit.id) ?? []).map((cell): WeekTableCell => {
        const mark = dayMark(cell, today);
        const label = t('cellAria', {
          habit: habit.title,
          day: long[isoWeekday(cell.date) - 1],
          date: formatLocalDate(cell.date, locale, { day: 'numeric' }),
          status: t(`common:${mark.labelKey}`),
        });
        return mark.status
          ? { type: 'status', status: mark.status, label, onClick: open(cell.date) }
          : { type: mark.scheduled ? 'scheduled' : 'unscheduled', label };
      }),
    };
  };
  const sharesOf = (lines: readonly PeriodLine[]) => ({
    dayPercents: data.days.map((date) => percentOf(countDays(lines, (day) => day === date))),
    totalPercent: percentOf(countDays(lines)),
  });

  const table = (kind: Kind) => {
    const every = ofKind(all, kind);
    const lines = ofKind(filters.lines, kind);
    const organized = new Map<string, OrganizedGroup<PeriodLine>[]>();
    for (const group of filters.organized(lines)) {
      const key = `${filters.grouping}/${group.levels[0]?.key ?? group.key}`;
      organized.set(key, [...(organized.get(key) ?? []), group]);
    }
    const groups = [...organized].map(([key, inside]): WeekTableGroup => {
      const outer = inside[0]?.levels[0];
      const items = inside.flatMap((group) => group.items);
      return {
        key,
        ...(outer ? { label: outer.label } : {}),
        ...(outer?.link ? { link: outer.link } : {}),
        progress: t('calendar:table.habits', { count: items.length }),
        ...sharesOf(items),
        subgroups: inside.map(({ levels: [, inner], items: rows }) => ({
          key: inner?.key ?? 'all',
          ...(inner?.link ? { heading: { label: inner.label, link: inner.link } } : {}),
          rows: rows.map(rowOf),
        })),
      };
    });
    if (lines.length === 0)
      return (
        <Text as="p" tone="muted">
          {every.length > 0
            ? t('calendar:filters.empty')
            : t(kind === 'build' ? 'calendar:table.noneBuild' : 'calendar:table.noneQuit')}
        </Text>
      );
    return (
      <WeekTable
        title={t(`calendar:table.${kind}`)}
        caption={t('tableLabel')}
        groups={groups}
        openKeys={groups.map(({ key }) => key).filter((key) => !choices.closedGroups.includes(key))}
        onOpenChange={choices.setGroupsOpen}
        collapseAllLabel={t('today:sections.collapseAll')}
        expandAllLabel={t('today:sections.expandAll')}
        {...sharesOf(lines)}
        {...(filters.active
          ? { overall: { label: t('calendar:table.all'), ...sharesOf(every) } }
          : {})}
        weekOf={start}
        weekStartDay={isoWeekday(start) - 1}
        today={today}
        locale={locale}
        onSelectDay={setOpenDay}
        dayLabel={(date) =>
          t('calendar:table.openDay', {
            date: formatLocalDate(date, locale, { weekday: 'long', day: 'numeric', month: 'long' }),
          })
        }
        labels={{
          counter: (met, scheduled) => t('counter', { met, scheduled }),
          day: filters.active ? t('calendar:table.filtered') : t('dayRow'),
          habit: t('habitColumn'),
          noneScheduled: t('noneScheduled'),
          total: t('total'),
        }}
        {...(kind === 'build'
          ? { example }
          : {
              legend: {
                goal: t(`common:${dayStatusLabelKey.target}`),
                minimum: t(`common:${dayStatusLabelKey.minimum}`),
                inProgress: t('common:status.inProgress'),
                missed: t(`common:${dayStatusLabelKey.failed}`),
                protected: t(`common:${dayStatusLabelKey.protected}`),
                pending: t(`common:${dayStatusLabelKey.pending}`),
                scheduled: t(`common:${dayStatusLabelKey.empty}`),
              },
            })}
      />
    );
  };

  const pages = (count: number) => t('calendar:example.pages', { count });
  const example: WeekTableExample = {
    note: t('calendar:example.note'),
    title: t('calendar:example.title'),
    days: [
      {
        when: long[0] ?? '',
        value: pages(20),
        status: 'goal-met',
        meaning: t(`common:${dayStatusLabelKey.target}`),
      },
      {
        when: long[1] ?? '',
        value: pages(12),
        status: 'min-met',
        meaning: t(`common:${dayStatusLabelKey.minimum}`),
      },
      {
        when: long[2] ?? '',
        value: pages(5),
        status: 'missed',
        meaning: t(`common:${dayStatusLabelKey.failed}`),
      },
      {
        when: long[3] ?? '',
        value: t('calendar:example.shield'),
        status: 'protected',
        meaning: t(`common:${dayStatusLabelKey.protected}`),
      },
      {
        when: t('calendar:example.today'),
        value: pages(4),
        status: 'in-progress',
        meaning: t('common:status.inProgress'),
      },
      {
        when: t('calendar:example.todayNoLog'),
        value: pages(0),
        status: 'pending',
        meaning: t(`common:${dayStatusLabelKey.pending}`),
      },
      {
        when: long[5] ?? '',
        value: t('calendar:example.toCome'),
        meaning: t(`common:${dayStatusLabelKey.empty}`),
      },
    ],
  };

  return (
    <Stack gap={5}>
      <TabsActions {...(all.length > 0 ? { end: filters.button } : {})}>
      <PeriodNavigator
        aria-label={t('title')}
        label={t('common:header.week', { number: data.week.number })}
        description={t('common:header.weekRange', weekRangeParts(start, end, locale))}
        previousLabel={t('previous')}
        nextLabel={t('next')}
        onPrevious={() => go(weekStartFor(addDaysLocal(start, -1), weekRule))}
        onNext={() => go(addDaysLocal(end, 1))}
        {...currentProps}
      />
      </TabsActions>
      {all.length === 0 ? (
        <CalendarEmpty period="week" />
      ) : (
        <>
          {filters.chips}
          <PeriodSummary
            size="week"
            lines={filters.lines}
            trend={trend}
            includes={filters.includes}
          />
          <Tabs
            aria-label={t('calendar:kinds.label')}
            invalidLabel={t('calendar:tabs.invalid')}
            value={choices.kind}
            onValueChange={(value) => choices.setKind(value as Kind)}
            items={KINDS.map((kind) => ({
              value: kind,
              label: t(`calendar:kinds.${kind}`),
              panel: kind === choices.kind ? table(kind) : null,
            }))}
          />
          <TrendCharts size="week" trend={trend} includes={filters.includes} today={today} />
        </>
      )}
      {data.report_available || start === current.start ? (
        <ReportLink size="week" period={data.report_available ? start : 'current'} />
      ) : null}
      {openHabit ? (
        <CalendarHabitDetail open={openHabit} today={today} onClose={() => setOpenHabit(null)} />
      ) : openDay ? (
        <DayDialog
          date={openDay}
          lastDay={current.end}
          filtered={filters.active}
          includes={filters.includes}
          onOpenHabit={setOpenHabit}
          onClose={() => setOpenDay(null)}
        />
      ) : null}
    </Stack>
  );
}
