import {
  PeriodNavigator,
  type PeriodNavigatorCurrentProps,
  Stack,
  Tabs,
  TabsActions,
  Text,
  WeekTable,
  type WeekTableCell,
  type WeekTableGroup,
  type WeekTableRow,
} from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { PageLoader } from '@/app/layout/page-loader';
import { CalculationGuide } from '@/features/calendar/calculation-guide';
import { CalendarEmpty } from '@/features/calendar/calendar-empty';
import { CalendarHabitDetail, type OpenHabit } from '@/features/calendar/calendar-habit-detail';
import { DayDialog } from '@/features/calendar/day-detail';
import {
  type Kind,
  linesOfWeek,
  occurring,
  type PeriodLine,
  type Share,
  shareOfDay,
  shareOfPeriod,
} from '@/features/calendar/period-model';
import { PeriodSummary, ReportLink, TrendCharts } from '@/features/calendar/period-insights';
import { ShareDialog } from '@/features/calendar/share-detail';
import { type ShareTarget, shareText } from '@/features/calendar/share-text';
import { useTrend } from '@/features/calendar/use-trend';
import type { CalendarChoices } from '@/features/calendar/use-calendar-choices';
import { ofKind, useCalendarFilters } from '@/features/calendar/use-calendar-filters';
import { useWeek } from '@/features/calendar/use-week';
import { weekExample } from '@/features/calendar/week-example';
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
import { dayMark } from '@/shared/lib/status-control';

const KINDS = ['build', 'quit'] as const;

/** The heat map always shows a figure: 0 while there is no result, which its hint explains. */
const figureOf = (share: Share) => (share === 'open' || share === 'free' ? 0 : share);

/**
 * The Week tab of Calendar (artboards 4a to 4c): the summary, the habits to build and those to quit
 * in a tab each, grouped by area, and the trend of the last weeks. A mark opens the habit on its
 * day, a name opens it today, the header of a day opens the whole day and a percentage opens the
 * habits behind it; nothing is logged here.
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
  const [openShare, setOpenShare] = useState<ShareTarget | null>(null);
  const [openHabit, setOpenHabit] = useState<OpenHabit | null>(null);
  const locale = i18n.language;
  const today = todayIn(me.data?.timezone ?? 'UTC');
  const weekRule = weekRuleOf(me.data);
  const current = weekInfo(today, weekRule);
  const trend = useTrend('week', data.week.start).data;
  const branches = branchesOf(useLifeTree().data ?? []);
  const all = linesOfWeek(data);
  const empty = occurring(all).length === 0;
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
    const counts = counters.get(habit.id);
    return {
      id: habit.id,
      name: habit.title,
      ...(branch ? { detail: nameIn(branch.subcategory, locale) } : {}),
      ...(isFuture ? {} : { onSelect: open(nameDay) }),
      color: areaColor[habit.area] ?? 'slate',
      // Days for a habit with chosen days, times for one that asks for some; never both.
      met: counts ? counts.met_days + counts.times.met : 0,
      scheduled: counts ? counts.due_days + counts.times.required : 0,
      cells: (cells.get(habit.id) ?? []).map((cell): WeekTableCell => {
        const mark = dayMark(cell, today);
        const status = t(`common:${mark.labelKey}`);
        const label = t('cellAria', {
          habit: habit.title,
          day: long[isoWeekday(cell.date) - 1],
          date: formatLocalDate(cell.date, locale, { day: 'numeric' }),
          status,
        });
        if (mark.status)
          return { type: 'status', status: mark.status, label, onClick: open(cell.date) };
        return mark.type === 'free'
          ? { type: 'free', label, text: status }
          : { type: mark.type ?? 'unscheduled', label };
      }),
    };
  };
  // A hidden habit says nothing of a day, but the times it met still count in the total.
  const sharesOf = (lines: readonly PeriodLine[]) => ({
    dayPercents: data.days.map((date) => figureOf(shareOfDay(occurring(lines), date, today))),
    totalPercent: figureOf(shareOfPeriod(lines, today)),
  });

  const table = (kind: Kind) => {
    const every = ofKind(all, kind);
    const lines = ofKind(filters.lines, kind);
    const shown = occurring(lines);
    const hidden = lines.length - shown.length;
    const note = hidden > 0 ? t('hiddenHabits', { count: hidden }) : undefined;
    const organized = new Map<string, OrganizedGroup<PeriodLine>[]>();
    for (const group of filters.organized(lines)) {
      const key = `${filters.grouping}/${group.levels[0]?.key ?? group.key}`;
      organized.set(key, [...(organized.get(key) ?? []), group]);
    }
    const itemsOf = (key: string) => (organized.get(key) ?? []).flatMap((group) => group.items);
    const filled = [...organized].filter(([key]) => occurring(itemsOf(key)).length > 0);
    const groups = filled.map(([key, inside]): WeekTableGroup => {
      const outer = inside[0]?.levels[0];
      const items = itemsOf(key);
      return {
        key,
        ...(outer ? { label: outer.label } : {}),
        ...(outer?.link ? { link: outer.link } : {}),
        progress: t('calendar:table.habits', { count: occurring(items).length }),
        ...sharesOf(items),
        subgroups: inside.flatMap(({ levels: [, inner], items: own }) => {
          const rows = occurring(own).map(rowOf);
          if (rows.length === 0) return [];
          return [
            {
              key: inner?.key ?? 'all',
              ...(inner?.link ? { heading: { label: inner.label, link: inner.link } } : {}),
              rows,
            },
          ];
        }),
      };
    });
    if (shown.length === 0)
      return (
        <Stack gap={1}>
          <Text as="p" tone="muted">
            {occurring(every).length > 0
              ? t('calendar:filters.empty')
              : t(kind === 'build' ? 'calendar:table.noneBuild' : 'calendar:table.noneQuit')}
          </Text>
          {note ? (
            <Text as="p" tone="muted" variant="caption">
              {note}
            </Text>
          ) : null}
        </Stack>
      );
    return (
      <WeekTable
        title={t(`calendar:table.${kind}`)}
        description={t(`calendar:table.${kind}Description`)}
        caption={t('tableLabel')}
        info={{
          label: t('calendar:guide.week.title'),
          content: <CalculationGuide size="week" kind={kind} />,
        }}
        groups={groups}
        openKeys={groups.map(({ key }) => key).filter((key) => !choices.closedGroups.includes(key))}
        onOpenChange={choices.setGroupsOpen}
        collapseAllLabel={t('today:sections.collapseAll')}
        expandAllLabel={t('today:sections.expandAll')}
        {...sharesOf(lines)}
        {...(filters.active
          ? { overall: { label: t('calendar:table.all'), ...sharesOf(every) } }
          : {})}
        shareInfo={({ date, group, overall }) => {
          const share: ShareTarget = {
            date,
            name: group
              ? groups.find(({ key }) => key === group)?.label
              : overall
                ? t('calendar:table.all')
                : filters.active
                  ? t('calendar:table.filtered')
                  : undefined,
            lines: group ? itemsOf(group) : overall ? every : lines,
          };
          const text = shareText({ ...share, t, locale, today });
          return text && { ...text, onClick: () => setOpenShare(share) };
        }}
        {...(note ? { note } : {})}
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
          day: filters.active ? t('calendar:table.filtered') : t('calendar:table.dayTotal'),
          habit: t('habitColumn'),
          noneScheduled: t('noneScheduled'),
          total: t('total'),
        }}
        example={weekExample(kind, t, locale)}
      />
    );
  };

  return (
    <Stack gap={5}>
      <TabsActions {...(empty ? {} : { end: filters.button })}>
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
      {empty ? (
        <CalendarEmpty period="week" hidden={all.length} />
      ) : (
        <>
          {filters.chips}
          <PeriodSummary
            size="week"
            current={start === current.start}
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
          lines={filters.lines}
          filtered={filters.active}
          includes={filters.shows}
          onOpenHabit={setOpenHabit}
          onClose={() => setOpenDay(null)}
        />
      ) : openShare ? (
        <ShareDialog share={openShare} today={today} onClose={() => setOpenShare(null)} />
      ) : null}
    </Stack>
  );
}
