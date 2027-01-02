import {
  PeriodNavigator,
  type PeriodNavigatorCurrentProps,
  Stack,
  Tabs,
  TabsActions,
  Text,
  WeekTable,
  type WeekTableGroup,
} from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { PageLoader } from '@/app/layout/page-loader';
import { WeekGuide } from '@/features/calendar/calculation-guide';
import { CalendarEmpty } from '@/features/calendar/calendar-empty';
import { CalendarHabitDetail, type OpenHabit } from '@/features/calendar/calendar-habit-detail';
import { DayDialog, type DayTarget } from '@/features/calendar/day-dialog';
import {
  type Kind,
  linesOfWeek,
  occurring,
  type PeriodLine,
  type Share,
  shareOfPeriod,
  weekShareOfDay,
} from '@/features/calendar/period-model';
import { PeriodSummary, ReportLink, TrendCharts } from '@/features/calendar/period-insights';
import { TotalDialog } from '@/features/calendar/share-detail';
import { type ShareTarget, shareText } from '@/features/calendar/share-text';
import { useTrend } from '@/features/calendar/use-trend';
import type { CalendarChoices } from '@/features/calendar/use-calendar-choices';
import { KINDS, ofKind, useCalendarFilters } from '@/features/calendar/use-calendar-filters';
import { useWeek } from '@/features/calendar/use-week';
import { useWeekRows } from '@/features/calendar/use-week-rows';
import { useLifeTree } from '@/features/categories/use-life-tree';
import type { OrganizedGroup } from '@/features/today/organize/organize';
import {
  addDaysLocal,
  formatLocalDate,
  isLocalDate,
  isoWeekday,
  todayIn,
  weekInfo,
  weekRangeParts,
  weekRuleOf,
  weekStartFor,
} from '@/shared/lib/dates';
import type { Week } from '@/shared/lib/week-completion';

/**
 * The Week tab of Calendar (artboards 4a to 4c): the summary, the habits to build and those to quit
 * in a tab each, grouped by area, and the trend of the last weeks. A mark opens the habit on its
 * day, a name opens it today, the header of a day and its percentage open the whole day, and any
 * other percentage opens the habits behind it; nothing is logged here.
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
  const [openDay, setOpenDay] = useState<DayTarget | null>(null);
  const [openTotal, setOpenTotal] = useState<ShareTarget | null>(null);
  const [openHabit, setOpenHabit] = useState<OpenHabit | null>(null);
  const locale = i18n.language;
  const today = todayIn(me.data?.timezone ?? 'UTC');
  const weekRule = weekRuleOf(me.data);
  const current = weekInfo(today, weekRule);
  const trend = useTrend('week', data.week.start).data;
  const all = linesOfWeek(data);
  const empty = occurring(all).length === 0;
  const filters = useCalendarFilters(all, choices, { organize: true });

  const { start, end } = data.week;
  const go = (date: string) => void navigate(`/calendar/week/${date}`);
  const currentProps: PeriodNavigatorCurrentProps =
    start === current.start
      ? {}
      : { currentLabel: t('backToCurrent'), onCurrent: () => void navigate('/calendar/week') };
  // The name opens the habit today, or on the last day of a week that is over; on none to come.
  const nameDay = start > current.end ? undefined : end < today ? end : today;
  const rowOf = useWeekRows({ today, onOpenHabit: setOpenHabit });
  // Every day has its figure; a total with no result yet is blank and keeps why, only read.
  const totalCell = (share: Share) =>
    typeof share === 'number' ? share : t(`calendar:share.blank.${share}`);
  // A hidden habit says nothing of a day, but the times it met still count in the total.
  const sharesOf = (lines: readonly PeriodLine[]) => ({
    dayPercents: data.days.map((date) => weekShareOfDay(occurring(lines), date, today).percent),
    totalPercent: totalCell(shareOfPeriod(lines)),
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
          const rows = occurring(own).map((line) => rowOf(line, data.days, nameDay));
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
          content: <WeekGuide kind={kind} />,
          width: '2xl',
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
          const onClick = () =>
            date
              ? setOpenDay({
                  date,
                  lines: share.lines,
                  filtered: filters.active && !overall,
                  group: group ? share.name : undefined,
                })
              : setOpenTotal(share);
          return text && { ...text, onClick };
        }}
        {...(note ? { note } : {})}
        weekOf={start}
        weekStartDay={isoWeekday(start) - 1}
        today={today}
        locale={locale}
        onSelectDay={(date) => setOpenDay({ date, lines, filtered: filters.active })}
        dayLabel={(date) =>
          t('calendar:table.openDay', {
            date: formatLocalDate(date, locale, { weekday: 'long', day: 'numeric', month: 'long' }),
          })
        }
        labels={{
          counter: (met, scheduled) => t('counter', { met, scheduled }),
          day: filters.active ? t('calendar:table.filtered') : t('calendar:table.dayTotal'),
          habit: t('habitColumn'),
          total: t('total'),
        }}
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
            today={today}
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
          target={openDay}
          kind={choices.kind}
          today={today}
          lastDay={current.end}
          onOpenHabit={setOpenHabit}
          onClose={() => setOpenDay(null)}
        />
      ) : openTotal ? (
        <TotalDialog share={openTotal} today={today} onClose={() => setOpenTotal(null)} />
      ) : null}
    </Stack>
  );
}
