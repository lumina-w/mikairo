import {
  CalendarGrid,
  type CalendarGridDay,
  heatmapLevel,
  PeriodNavigator,
  type PeriodNavigatorCurrentProps,
  SegmentedControl,
  Stack,
  Tabs,
  TabsActions,
  Text,
} from '@mikairo/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate, useParams } from 'react-router';
import { MainPage } from '@/app/layout/main-page';
import { PageLoader } from '@/app/layout/page-loader';
import { useMe } from '@/features/account/use-me';
import { MonthGuide } from '@/features/calendar/calculation-guide';
import { CalendarEmpty } from '@/features/calendar/calendar-empty';
import { CalendarHabitDetail, type OpenHabit } from '@/features/calendar/calendar-habit-detail';
import { DayDialog } from '@/features/calendar/day-dialog';
import { MonthList } from '@/features/calendar/month-list';
import {
  MonthPatterns,
  PeriodSummary,
  ReportLink,
  SectionTitle,
  TrendCharts,
} from '@/features/calendar/period-insights';
import { useTrend } from '@/features/calendar/use-trend';
import {
  type CalendarMonth,
  type Kind,
  linesOfMonth,
  monthDays,
  occurring,
} from '@/features/calendar/period-model';
import {
  type CalendarChoices,
  type MonthLayout,
  useCalendarChoices,
} from '@/features/calendar/use-calendar-choices';
import { KINDS, ofKind, useCalendarFilters } from '@/features/calendar/use-calendar-filters';
import { WeekView } from '@/features/calendar/week-view';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import {
  formatLocalDate,
  isLocalDate,
  type LocalDate,
  todayIn,
  weekInfo,
  weekRuleOf,
  weekStartDayOn,
} from '@/shared/lib/dates';
import { capitalizeFirst, formatPercent } from '@/shared/lib/format';
import { dayMark } from '@/shared/lib/status-control';

const VIEWS = ['week', 'month'] as const;
type CalendarView = (typeof VIEWS)[number];
const isView = (value: string): value is CalendarView =>
  (VIEWS as readonly string[]).includes(value);
const isMonthParam = (value: string) => isLocalDate(value) || /^\d{4}-\d{2}$/.test(value);

function parseParam(
  param: string | undefined,
  today: string,
): { month: string; day: string | null } {
  if (param && isLocalDate(param)) return { month: param.slice(0, 7), day: param };
  if (param && isMonthParam(param)) return { month: param.slice(0, 7), day: null };
  return { month: today.slice(0, 7), day: null };
}

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const date = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

/**
 * Calendar (navigation.md) on `/calendar/:view?/:param?`: the Week tab (`/calendar`,
 * `/calendar/week/:isoWeek`) absorbs the old week view and the Month tab (`/calendar/month/:param`)
 * holds the month grid and the day detail. An old `/calendar/:month-or-date` link opens the Month
 * tab.
 */
export function CalendarPage() {
  const { view: rawView, param } = useParams();
  const { t } = useTranslation(['calendar', 'common']);
  const navigate = useNavigate();
  const choices = useCalendarChoices();
  if (rawView !== undefined && !isView(rawView))
    return (
      <Navigate to={isMonthParam(rawView) ? `/calendar/month/${rawView}` : '/calendar'} replace />
    );
  const view: CalendarView = rawView ?? 'week';

  return (
    <MainPage title={t('title')} description={t('description')}>
      <Tabs
        aria-label={t('tabs.label')}
        invalidLabel={t('tabs.invalid')}
        value={view}
        onValueChange={(value) => void navigate(`/calendar/${value}`)}
        items={VIEWS.map((item) => ({
          value: item,
          label: t(`tabs.${item}`),
          panel:
            item !== view ? null : item === 'week' ? (
              <WeekView isoWeek={param} choices={choices} />
            ) : (
              <MonthView param={param} choices={choices} />
            ),
        }))}
      />
    </MainPage>
  );
}

/**
 * The Month tab (5a to 5c): the summary, the month as a grid of days or a list of weeks, with the
 * habits to build and those to quit in a tab each as in the week, and what repeats in it. With one
 * habit chosen in the filters the grid is the month of that habit. A day opens over it.
 */
function MonthView({ param, choices }: { param: string | undefined; choices: CalendarChoices }) {
  const me = useMe();
  const today = todayIn(me.data?.timezone ?? 'UTC');
  const { month, day } = parseParam(param, today);
  const [year, monthNumber] = month.split('-').map(Number) as [number, number];
  const calendar = useQuery({
    queryKey: queryKeys.views.month(year, monthNumber),
    queryFn: () =>
      unwrap(api.GET('/calendar/month', { params: { query: { year, month: monthNumber } } })),
  });
  const tree = useLifeTree();
  // The list groups by area, as the week: drawn before them, its rows would move under a finger.
  if (calendar.isPending || (choices.preferences.month === 'list' && tree.isLoading))
    return <PageLoader />;
  if (calendar.isError) throw calendar.error;
  return (
    <LoadedMonth data={calendar.data} month={month} day={day} today={today} choices={choices} />
  );
}

function LoadedMonth({
  data,
  month,
  day,
  today,
  choices,
}: {
  data: CalendarMonth;
  month: string;
  day: LocalDate | null;
  today: LocalDate;
  choices: CalendarChoices;
}) {
  const { t, i18n } = useTranslation(['calendar', 'common']);
  const navigate = useNavigate();
  const me = useMe();
  const locale = i18n.language;
  const weekRule = weekRuleOf(me.data);
  const [openHabit, setOpenHabit] = useState<OpenHabit | null>(null);
  const first = `${month}-01`;
  const thisMonth = today.slice(0, 7);
  const trend = useTrend('month', first).data;
  const all = linesOfMonth(data);
  const layout: MonthLayout = choices.preferences.month ?? 'grid';
  const filters = useCalendarFilters(all, choices, { organize: layout === 'list' });
  // The totals also count the times of a habit with nothing to show; the days and the list do not.
  const { lines } = filters;
  const { kind } = choices;
  const kindLines = ofKind(lines, kind);
  const shown = occurring(kindLines);
  const empty = occurring(all).length === 0;

  const title = capitalizeFirst(
    formatLocalDate(first, locale, { month: 'long', year: 'numeric' }),
    locale,
  );
  const goMonth = (next: string) => void navigate(`/calendar/month/${next}`);
  const currentProps: PeriodNavigatorCurrentProps =
    month === thisMonth
      ? {}
      : { currentLabel: t('month.current'), onCurrent: () => goMonth(thisMonth) };

  const byDate = new Map(monthDays(data, shown, today).map((item) => [item.date, item]));
  const only = shown.length === 1 && filters.active ? shown[0] : undefined;
  // A day with no share is its number alone; the name of the day says why.
  const days: CalendarGridDay[] = [...byDate.values()].map(({ date, share }) =>
    typeof share === 'number'
      ? { date, level: heatmapLevel(share / 100), pct: share }
      : { date, level: 0, pct: null },
  );

  const grid = (
    <CalendarGrid
      aria-label={title}
      days={days}
      info={{ label: t('guide.month.title'), content: <MonthGuide />, width: 'xl' }}
      month={month}
      selectedDate={day ?? undefined}
      today={today}
      locale={locale}
      weekStartDay={weekStartDayOn(today, weekRule)}
      onSelectDay={goMonth}
      dayLabel={({ date }) => {
        const name = formatLocalDate(date, locale, { day: 'numeric', month: 'long' });
        const own = only?.days.find((item) => item.date === date);
        if (only && own)
          return t('month.habitDay', {
            date: name,
            status: t(
              `common:${
                dayMark(
                  {
                    date,
                    status: own.status,
                    total_value: own.value ?? 0,
                    times_result: own.timesResult,
                  },
                  today,
                  only.habit.kind,
                ).labelKey
              }`,
            ),
          });
        const share = byDate.get(date)?.share ?? 'nothingDue';
        return typeof share === 'number'
          ? t('dayAria', { date: name, percent: formatPercent(share / 100, locale) })
          : t('month.habitDay', { date: name, status: t(`share.blank.${share}`) });
      }}
    />
  );

  return (
    <Stack gap={5}>
      <TabsActions {...(empty ? {} : { end: filters.button })}>
        <PeriodNavigator
          aria-label={t('month.label')}
          label={title}
          previousLabel={t('previousMonth')}
          nextLabel={t('nextMonth')}
          onPrevious={() => goMonth(shiftMonth(month, -1))}
          onNext={() => goMonth(shiftMonth(month, 1))}
          {...currentProps}
        />
      </TabsActions>
      {empty ? (
        <CalendarEmpty period="month" hidden={all.length} />
      ) : (
        <>
          {filters.chips}
          <PeriodSummary
            size="month"
            current={month === thisMonth}
            lines={lines}
            trend={trend}
            includes={filters.includes}
            today={today}
          />
        </>
      )}
      <Stack gap={3}>
        <SectionTitle
          title={t('month.days')}
          description={t('month.daysDescription')}
          action={
            empty ? undefined : (
              <Stack>
                <SegmentedControl
                  size="sm"
                  aria-label={t('view.label', { section: t('month.days') })}
                  value={layout}
                  onValueChange={(value) => choices.organize({ month: value as MonthLayout })}
                  options={[
                    { value: 'grid', label: t('view.calendar') },
                    { value: 'list', label: t('view.list') },
                  ]}
                />
              </Stack>
            )
          }
        />
        {empty ? (
          grid
        ) : (
          <Tabs
            aria-label={t('kinds.label')}
            invalidLabel={t('tabs.invalid')}
            value={kind}
            onValueChange={(value) => choices.setKind(value as Kind)}
            items={KINDS.map((item) => ({
              value: item,
              label: t(`kinds.${item}`),
              panel:
                item === kind ? (
                  <Stack gap={3}>
                    {shown.length === 0 ? (
                      <Text as="p" tone="muted">
                        {occurring(ofKind(all, kind)).length > 0
                          ? t('filters.empty')
                          : t(kind === 'build' ? 'month.noneBuild' : 'month.noneQuit')}
                      </Text>
                    ) : null}
                    {layout === 'grid' ? (
                      grid
                    ) : shown.length > 0 ? (
                      <MonthList
                        data={data}
                        kind={kind}
                        lines={kindLines}
                        every={ofKind(all, kind)}
                        filters={filters}
                        choices={choices}
                        today={today}
                        weekRule={weekRule}
                        onSelectDay={goMonth}
                        onOpenHabit={setOpenHabit}
                      />
                    ) : null}
                  </Stack>
                ) : null,
            }))}
          />
        )}
      </Stack>
      {empty ? null : (
        <>
          <MonthPatterns lines={lines} closed={month < thisMonth} />
          <TrendCharts size="month" trend={trend} includes={filters.includes} today={today} />
        </>
      )}
      {month <= thisMonth && !empty ? (
        <ReportLink size="month" period={month === thisMonth ? 'current' : first} />
      ) : null}
      {openHabit ? (
        <CalendarHabitDetail open={openHabit} today={today} onClose={() => setOpenHabit(null)} />
      ) : day ? (
        <DayDialog
          key={day}
          target={{ date: day, lines: kindLines, filtered: filters.active }}
          kind={kind}
          today={today}
          lastDay={weekInfo(today, weekRule).end}
          onOpenHabit={setOpenHabit}
          onClose={() => goMonth(month)}
        />
      ) : null}
    </Stack>
  );
}
