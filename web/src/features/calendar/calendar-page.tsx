import {
  Button,
  CalendarDayDetail,
  CalendarGrid,
  Card,
  Dialog,
  IconButton,
  ListRow,
  PageTemplate,
  SplitTemplate,
  Stack,
  StatusControl,
  Text,
  type CalendarGridDay,
} from '@mikairo/ui';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, ChevronLeft, ChevronRight, Pencil, Timer } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { PageLoader } from '@/app/layout/page-loader';
import { shouldFocusHeading } from '@/app/routing/route-focus';
import { useMe } from '@/features/account/use-me';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import {
  formatInstant,
  formatLocalDate,
  isLocalDate,
  todayIn,
  type WeekStartDay,
} from '@/shared/lib/dates';
import { capitalizeFirst, formatNumber, formatPercent } from '@/shared/lib/format';
import { controlStatus } from '@/shared/lib/status-control';
import { dayStatusStyle } from '@/shared/ui/atoms/day-status-style';
import { ResponsiveVisibility } from '@/shared/ui/atoms/responsive-visibility';
import { heatLevel } from '@/shared/ui/organisms/heat-level';

type CalendarDay = components['schemas']['CalendarDay'];
type DayHabit = CalendarDay['habits'][number];
type DayEvent = CalendarDay['events'][number];
interface DayEntry {
  id: string;
  manual: boolean;
  title: string;
  time: string;
  source: string;
}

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

  if (calendar.isPending) return <PageLoader />;
  if (calendar.isError) throw calendar.error;
  const title = new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, monthNumber - 1, 1)));

  function open(date: string) {
    void navigate(`/calendar/${date}`);
  }

  const byDate = new Map(calendar.data.days.map((d) => [d.date, d]));
  const days: CalendarGridDay[] = calendar.data.days.map((d) => ({
    date: d.date,
    level: d.due > 0 ? heatLevel(d.completion_rate) : 0,
    pct: d.due > 0 ? Math.round((d.completion_rate ?? 0) * 100) : null,
    ...(d.due > 0 ? { detail: `${d.met}/${d.due}` } : {}),
  }));
  const dayTitle = (date: string) =>
    capitalizeFirst(
      formatLocalDate(date, locale, { weekday: 'long', day: 'numeric', month: 'long' }),
      locale,
    );

  return (
    <PageTemplate
      title={capitalizeFirst(title, locale)}
      documentTitle={t('common:pageTitle', { page: t('title') })}
      focusTitle={shouldFocusHeading()}
      actions={
        <Stack direction="horizontal" gap={1}>
          <IconButton
            aria-label={t('previousMonth')}
            icon={ChevronLeft}
            onClick={() => void navigate(`/calendar/${shiftMonth(month, -1)}`)}
          />
          <IconButton
            aria-label={t('nextMonth')}
            icon={ChevronRight}
            onClick={() => void navigate(`/calendar/${shiftMonth(month, 1)}`)}
          />
        </Stack>
      }
    >
      {/* The aside holds the day from 1024 px; below it the day opens in the Dialog instead. */}
      <SplitTemplate
        asideWidth="md"
        aside={
          <ResponsiveVisibility show="desktop">
            {day ? (
              <Card
                as="section"
                aria-label={formatLocalDate(day, locale, { day: 'numeric', month: 'long' })}
              >
                <DayDetail date={day} />
              </Card>
            ) : null}
          </ResponsiveVisibility>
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
          onSelectDay={open}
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
      <ResponsiveVisibility show="mobile">
        <Dialog
          open={Boolean(day)}
          onClose={() => void navigate(`/calendar/${month}`)}
          title={day ? dayTitle(day) : ''}
          closeLabel={t('day.close')}
        >
          {day ? <DayDetail date={day} embedded /> : null}
        </Dialog>
      </ResponsiveVisibility>
    </PageTemplate>
  );
}

/** Day detail (5b): habits with status and value, logs and sessions, calendar blocks. */
function DayDetail({ date, embedded = false }: { date: string; embedded?: boolean }) {
  const { t, i18n } = useTranslation(['calendar', 'common', 'habitDetail']);
  const me = useMe();
  const locale = i18n.language;
  const timezone = me.data?.timezone ?? 'UTC';
  const detail = useQuery({
    queryKey: queryKeys.views.day(date),
    queryFn: () => unwrap(api.GET('/calendar/days/{date}', { params: { path: { date } } })),
  });
  if (!detail.data)
    return (
      <Text variant="bodySm" tone="muted">
        {t('common:a11y.loading')}
      </Text>
    );
  const { habits, events } = detail.data;
  const done = habits.filter(
    (h) => h.status === 'minimum' || h.status === 'target' || h.status === 'protected',
  ).length;
  const clock = (instant: string) =>
    formatInstant(instant, timezone, locale, { hour: 'numeric', minute: '2-digit' });
  const entries: DayEntry[] = habits.flatMap((item) => [
    ...item.logs.map((log) => ({
      id: log.id,
      manual: log.source === 'manual',
      title: `${item.habit.title} · ${formatNumber(log.value, locale)}`,
      time: clock(log.client_created_at),
      source: t(`habitDetail:page.source.${log.source}`),
    })),
    ...item.sessions.map((session) => ({
      id: session.id,
      manual: false,
      title: `${item.habit.title} · ${t('day.minutes', { count: Math.round(session.focused_seconds / 60) })}`,
      time: session.ended_at
        ? `${clock(session.started_at)}–${clock(session.ended_at)}`
        : clock(session.started_at),
      source: t('day.session'),
    })),
  ]);

  return (
    <CalendarDayDetail<DayHabit, DayEntry, DayEvent>
      date={date}
      locale={locale}
      showHeading={!embedded}
      summary={t('day.summary', {
        done,
        total: habits.length,
        percent: habits.length ? formatPercent(done / habits.length, locale) : '-',
      })}
      habits={{
        title: t('day.habits'),
        emptyLabel: t('day.noHabits'),
        items: habits,
        getKey: (item) => item.habit.id,
        renderItem: (item) => {
          const status = controlStatus[item.status];
          const label = t(`common:${dayStatusStyle[item.status].labelKey}`);
          return (
            <ListRow
              leading={status ? <StatusControl status={status} label={label} /> : undefined}
              title={item.habit.title}
              description={
                item.total_value ? `${label} · ${formatNumber(item.total_value, locale)}` : label
              }
            />
          );
        },
      }}
      logs={{
        title: t('day.logs'),
        emptyLabel: t('day.noLogs'),
        items: entries,
        getKey: (entry) => entry.id,
        renderItem: (entry) => (
          <ListRow
            icon={entry.manual ? Pencil : Timer}
            title={entry.title}
            description={entry.time}
            value={entry.source}
          />
        ),
      }}
      blocks={
        events.length > 0
          ? {
              title: t('day.blocks'),
              emptyLabel: t('day.noBlocks'),
              items: events,
              getKey: (event) => event.id,
              renderItem: (event) => (
                <ListRow
                  icon={CalendarDays}
                  title={event.title}
                  value={`${clock(event.start_at)}–${clock(event.end_at)}`}
                />
              ),
            }
          : undefined
      }
    />
  );
}
