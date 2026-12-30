import {
  Button,
  CalendarGrid,
  Card,
  Dialog,
  PeriodNavigator,
  type PeriodNavigatorCurrentProps,
  SplitTemplate,
  Stack,
  Tabs,
  type CalendarGridDay,
  heatmapLevel,
} from '@mikairo/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate, useParams } from 'react-router';
import { MainPage } from '@/app/layout/main-page';
import { PageLoader } from '@/app/layout/page-loader';
import { useMe } from '@/features/account/use-me';
import { CalendarEmpty } from '@/features/calendar/calendar-empty';
import { DayDetail } from '@/features/calendar/day-detail';
import { WeekView } from '@/features/calendar/week-view';
import { DESKTOP_QUERY, useMediaQuery } from '@/shared/hooks/use-media-query';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import {
  formatLocalDate,
  isLocalDate,
  todayIn,
  weekRuleOf,
  weekStartDayOn,
} from '@/shared/lib/dates';
import { capitalizeFirst, formatPercent } from '@/shared/lib/format';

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
              <WeekView isoWeek={param} />
            ) : (
              <MonthView param={param} />
            ),
        }))}
      />
    </MainPage>
  );
}

/** The Month tab (5a, 5c): a roving-tabindex day grid and the day detail (5b) beside it or in a dialog. */
function MonthView({ param }: { param: string | undefined }) {
  const { t, i18n } = useTranslation(['calendar', 'common']);
  const navigate = useNavigate();
  const me = useMe();
  const locale = i18n.language;
  const today = todayIn(me.data?.timezone ?? 'UTC');
  const { month, day } = parseParam(param, today);
  const [year, monthNumber] = month.split('-').map(Number) as [number, number];
  const weekStartDay = weekStartDayOn(today, weekRuleOf(me.data));
  const [asList, setAsList] = useState(false);
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const calendar = useQuery({
    queryKey: queryKeys.views.month(year, monthNumber),
    queryFn: () =>
      unwrap(api.GET('/calendar/month', { params: { query: { year, month: monthNumber } } })),
  });

  if (calendar.isPending) return <PageLoader />;
  if (calendar.isError) throw calendar.error;
  const title = capitalizeFirst(
    new Intl.DateTimeFormat(locale, {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(year, monthNumber - 1, 1))),
    locale,
  );
  const goMonth = (next: string) => void navigate(`/calendar/month/${next}`);
  const currentProps: PeriodNavigatorCurrentProps =
    month === today.slice(0, 7)
      ? {}
      : { currentLabel: t('month.current'), onCurrent: () => goMonth(today.slice(0, 7)) };

  const empty = calendar.data.days.every((d) => d.due === 0);
  const byDate = new Map(calendar.data.days.map((d) => [d.date, d]));
  const days: CalendarGridDay[] = calendar.data.days.map((d) => ({
    date: d.date,
    level: d.due > 0 ? heatmapLevel(d.completion_rate) : 0,
    pct: d.due > 0 ? Math.round((d.completion_rate ?? 0) * 100) : null,
    ...(d.due > 0 ? { detail: `${d.met}/${d.due}` } : {}),
  }));
  const dayTitle = (date: string) =>
    capitalizeFirst(
      formatLocalDate(date, locale, { weekday: 'long', day: 'numeric', month: 'long' }),
      locale,
    );

  return (
    <Stack gap={4}>
      <PeriodNavigator
        aria-label={t('month.label')}
        label={title}
        previousLabel={t('previousMonth')}
        nextLabel={t('nextMonth')}
        onPrevious={() => goMonth(shiftMonth(month, -1))}
        onNext={() => goMonth(shiftMonth(month, 1))}
        {...currentProps}
      />
      {/* The aside holds the day from 1024 px; below it the day opens in the Dialog instead. A
          desktop window whose page is narrower than 1024 px stacks the aside under the grid. */}
      <SplitTemplate
        asideWidth="md"
        aside={
          desktop && day ? (
            <Card
              as="section"
              aria-label={formatLocalDate(day, locale, { day: 'numeric', month: 'long' })}
            >
              <DayDetail date={day} />
            </Card>
          ) : empty && !day ? (
            <CalendarEmpty period="month" />
          ) : null
        }
      >
        <CalendarGrid
          aria-label={title}
          days={days}
          month={month}
          selectedDate={day ?? undefined}
          today={today}
          locale={locale}
          weekStartDay={weekStartDay}
          view={asList ? 'list' : 'grid'}
          onSelectDay={(date) => goMonth(date)}
          dayLabel={({ date }) => {
            const info = byDate.get(date);
            return t('dayAria', {
              date: formatLocalDate(date, locale, { day: 'numeric', month: 'long' }),
              percent:
                info?.completion_rate == null ? '-' : formatPercent(info.completion_rate, locale),
            });
          }}
          labels={{
            completion: t('list.completion'),
            date: t('list.date'),
            unscheduled: t('common:status.notScheduled'),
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
      </SplitTemplate>
      <Dialog
        open={!desktop && Boolean(day)}
        onClose={() => goMonth(month)}
        title={day ? dayTitle(day) : ''}
        closeLabel={t('day.close')}
      >
        {day && !desktop ? <DayDetail date={day} embedded /> : null}
      </Dialog>
    </Stack>
  );
}
