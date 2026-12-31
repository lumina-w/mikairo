import {
  Button,
  CalendarGrid,
  type CalendarGridDay,
  heatmapLevel,
  PeriodNavigator,
  type PeriodNavigatorCurrentProps,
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
import { CalculationGuide } from '@/features/calendar/calculation-guide';
import { CalendarEmpty } from '@/features/calendar/calendar-empty';
import { CalendarHabitDetail, type OpenHabit } from '@/features/calendar/calendar-habit-detail';
import { DayDialog } from '@/features/calendar/day-detail';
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
  linesOfMonth,
  type MonthDay,
  monthDays,
  occurring,
  percentOf,
  share,
} from '@/features/calendar/period-model';
import { type CalendarChoices, useCalendarChoices } from '@/features/calendar/use-calendar-choices';
import { useCalendarFilters } from '@/features/calendar/use-calendar-filters';
import { WeekView } from '@/features/calendar/week-view';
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
import { dayStatusLabelKey } from '@/shared/lib/day-status';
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
 * The Month tab (5a to 5c): the summary, the month as a grid of days or a list, and what repeats in
 * it. With one habit chosen in the filters the grid is the month of that habit. A day opens over it.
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
  if (calendar.isPending) return <PageLoader />;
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
  const [asList, setAsList] = useState(false);
  const [openHabit, setOpenHabit] = useState<OpenHabit | null>(null);
  const first = `${month}-01`;
  const thisMonth = today.slice(0, 7);
  const trend = useTrend('month', first).data;
  const all = linesOfMonth(data);
  const filters = useCalendarFilters(all, choices);
  // The totals also count the times of a habit with nothing to show; the days and the list do not.
  const { lines } = filters;
  const shown = occurring(lines);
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

  const byDate = new Map(monthDays(data, shown).map((item) => [item.date, item]));
  const only = shown.length === 1 && filters.active ? shown[0] : undefined;
  const statusOfOnly = (date: LocalDate) => only?.days.find((item) => item.date === date)?.status;
  /** Why a day has no share: still open, or free; a day that is not one of the only habit is neither. */
  const openLabelOf = ({ date, due, free }: MonthDay) => {
    if (due > 0) return t(date > today ? 'common:status.scheduled' : 'common:status.pending');
    return free && statusOfOnly(date) !== 'not_due'
      ? t(`common:${dayStatusLabelKey.empty}`)
      : undefined;
  };
  // The grid shows an open day as its number alone, and one no habit applies to as a dashed box.
  const days: CalendarGridDay[] = [...byDate.values()].map((item) => {
    const { date, due, counts } = item;
    const pct = percentOf(counts);
    const openLabel = openLabelOf(item);
    if (pct === null && openLabel) return { date, level: 0, pct, openLabel };
    return {
      date,
      level: due > 0 ? heatmapLevel(share(counts)) : 0,
      pct,
      ...(due > 0 ? { detail: `${counts.met}/${due}` } : {}),
    };
  });
  const notApplicable = t(`common:${dayStatusLabelKey.not_due}`);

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
          {shown.length === 0 ? (
            <Text as="p" tone="muted">
              {t('filters.empty')}
            </Text>
          ) : null}
          <PeriodSummary
            size="month"
            current={month === thisMonth}
            lines={lines}
            trend={trend}
            includes={filters.includes}
          />
        </>
      )}
      <Stack gap={3}>
        <SectionTitle title={t('month.days')} description={t('month.daysDescription')} />
        <CalendarGrid
          aria-label={title}
          days={days}
          info={{ label: t('guide.month.title'), content: <CalculationGuide size="month" /> }}
          month={month}
          selectedDate={day ?? undefined}
          today={today}
          locale={locale}
          weekStartDay={weekStartDayOn(today, weekRule)}
          view={asList ? 'list' : 'grid'}
          onSelectDay={goMonth}
          dayLabel={({ date }) => {
            const name = formatLocalDate(date, locale, { day: 'numeric', month: 'long' });
            const own = only?.days.find((item) => item.date === date);
            if (own)
              return t('month.habitDay', {
                date: name,
                status: t(
                  `common:${
                    dayMark(
                      { date, status: own.status, total_value: 0, times_result: own.timesResult },
                      today,
                    ).labelKey
                  }`,
                ),
              });
            const item = byDate.get(date);
            const value = item ? share(item.counts) : null;
            return value === null
              ? t('month.habitDay', {
                  date: name,
                  status: (item && openLabelOf(item)) ?? notApplicable,
                })
              : t('dayAria', { date: name, percent: formatPercent(value, locale) });
          }}
          labels={{
            completion: t('list.completion'),
            date: t('list.date'),
            unscheduled: notApplicable,
          }}
          legendAction={
            <Button
              variant="ghost"
              size="sm"
              aria-pressed={asList}
              onClick={() => setAsList((v) => !v)}
            >
              {t('common:actions.viewAsList')}
            </Button>
          }
        />
      </Stack>
      {empty ? null : (
        <>
          <MonthPatterns lines={lines} />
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
          date={day}
          lastDay={weekInfo(today, weekRule).end}
          lines={lines}
          filtered={filters.active}
          includes={filters.shows}
          onOpenHabit={setOpenHabit}
          onClose={() => goMonth(month)}
        />
      ) : null}
    </Stack>
  );
}
