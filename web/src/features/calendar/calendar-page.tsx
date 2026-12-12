import { ResponsiveVisibility } from '@/shared/ui/atoms/responsive-visibility';
import { SplitLayout } from '@/shared/ui/templates/split-layout';
import { Inline } from '@/shared/ui/atoms/inline';
import { SupportingText } from '@/shared/ui/atoms/supporting-text';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { CalendarDayList } from '@/shared/ui/organisms/calendar-day-list';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import { formatLocalDate, isLocalDate, todayIn, type WeekStartDay } from '@/shared/lib/dates';
import { capitalizeFirst } from '@/shared/lib/format';
import { Button, IconButton } from '@/shared/ui/atoms/button';
import { Dialog } from '@/shared/ui/organisms/dialog';
import { CalendarGrid } from '@/shared/ui/organisms/calendar-grid';
import { CalendarDayDetail } from '@/shared/ui/organisms/calendar-day-detail';
import { Page } from '@/shared/ui/templates/page';
import { PageSkeleton } from '@/shared/ui/templates/page-skeleton';

function parseParam(
  param: string | undefined,
  today: string,
): { month: string; day: string | null } {
  if (param && isLocalDate(param)) return { month: param.slice(0, 7), day: param };
  if (param && /^\d{4}-\d{2}$/.test(param)) return { month: param, day: null };
  return { month: today.slice(0, 7), day: null };
}

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const date = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** Monthly calendar (5a, 5c) with a roving-tabindex day grid and the day detail (5b) in a sheet. */
export function CalendarPage() {
  const { param } = useParams();
  const { t, i18n } = useTranslation(['calendar', 'common', 'week']);
  const navigate = useNavigate();
  const me = useMe();
  const locale = i18n.language;
  const today = todayIn(me.data?.timezone ?? 'UTC');
  const { month, day } = parseParam(param, today);
  const [year, monthNumber] = month.split('-').map(Number) as [number, number];
  const weekStartDay = (me.data?.week_start_day ?? 0) as WeekStartDay;
  const [asList, setAsList] = useState(false);
  const calendar = useQuery({
    queryKey: queryKeys.views.month(year, monthNumber),
    queryFn: () =>
      unwrap(api.GET('/calendar/month', { params: { query: { year, month: monthNumber } } })),
  });

  if (calendar.isPending) return <PageSkeleton />;
  if (calendar.isError) throw calendar.error;
  const title = new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, monthNumber - 1, 1)));

  function open(date: string) {
    void navigate(`/calendar/${date}`);
  }

  return (
    <Page
      title={t('title')}
      heading={capitalizeFirst(title, locale)}
      actions={
        <Inline variant="compact">
          <IconButton
            label={t('previousMonth')}
            onClick={() => void navigate(`/calendar/${shiftMonth(month, -1)}`)}
          >
            <ChevronLeft size={20} strokeWidth={1.75} aria-hidden="true" />
          </IconButton>
          <IconButton
            label={t('nextMonth')}
            onClick={() => void navigate(`/calendar/${shiftMonth(month, 1)}`)}
          >
            <ChevronRight size={20} strokeWidth={1.75} aria-hidden="true" />
          </IconButton>
          <Button
            variant="ghost"
            size={40}
            aria-pressed={asList}
            onClick={() => setAsList((v) => !v)}
          >
            {t('common:actions.viewAsList')}
          </Button>
        </Inline>
      }
    >
      <SplitLayout variant="calendar">
        {asList ? (
          <CalendarDayList days={calendar.data.days} locale={locale} onOpen={open} />
        ) : (
          <CalendarGrid
            days={calendar.data.days}
            month={month}
            selectedDay={day}
            today={today}
            title={title}
            locale={locale}
            weekStartDay={weekStartDay}
            onOpen={open}
          />
        )}
        <ResponsiveVisibility show="desktop">
          {day ? <DayDetail date={day} /> : null}
        </ResponsiveVisibility>
      </SplitLayout>
      <ResponsiveVisibility show="mobile">
        <Dialog
          open={Boolean(day)}
          onClose={() => void navigate(`/calendar/${month}`)}
          title={
            day
              ? capitalizeFirst(
                  formatLocalDate(day, locale, { weekday: 'long', day: 'numeric', month: 'long' }),
                  locale,
                )
              : ''
          }
        >
          {day ? <DayDetail date={day} embedded /> : null}
        </Dialog>
      </ResponsiveVisibility>
    </Page>
  );
}

/** Day detail (5b): habits with status and value, logs and sessions, calendar blocks. */
function DayDetail({ date, embedded = false }: { date: string; embedded?: boolean }) {
  const { t, i18n } = useTranslation(['calendar', 'common']);
  const me = useMe();
  const locale = i18n.language;
  const timezone = me.data?.timezone ?? 'UTC';
  const detail = useQuery({
    queryKey: queryKeys.views.day(date),
    queryFn: () => unwrap(api.GET('/calendar/days/{date}', { params: { path: { date } } })),
  });
  if (!detail.data) return <SupportingText size="sm">{t('common:a11y.loading')}</SupportingText>;
  return (
    <CalendarDayDetail
      detail={detail.data}
      date={date}
      embedded={embedded}
      timezone={timezone}
      locale={locale}
    />
  );
}
