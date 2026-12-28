import { CalendarDayDetail, ListRow, StatusControl, Text } from '@mikairo/ui';
import { useQuery } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarDays, Pencil, Timer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import { formatInstant, todayIn } from '@/shared/lib/dates';
import { formatNumber, formatPercent } from '@/shared/lib/format';
import { dayMark } from '@/shared/lib/status-control';
import { isMet } from '@/shared/lib/week-completion';
import { db } from '@/shared/offline/db';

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

/** Day detail (5b): habits with status and value, logs and sessions, calendar blocks. */
export function DayDetail({ date, embedded = false }: { date: string; embedded?: boolean }) {
  const { t, i18n } = useTranslation(['calendar', 'common', 'habitDetail', 'onboarding']);
  const me = useMe();
  const locale = i18n.language;
  const timezone = me.data?.timezone ?? 'UTC';
  const detail = useQuery({
    queryKey: queryKeys.views.day(date),
    queryFn: () => unwrap(api.GET('/calendar/days/{date}', { params: { path: { date } } })),
  });
  const stored = useLiveQuery(() => db.habits.toArray(), [], []);
  if (!detail.data)
    return (
      <Text variant="bodySm" tone="muted">
        {t('common:a11y.loading')}
      </Text>
    );
  const { habits, events } = detail.data;
  const today = todayIn(timezone);
  // The day carries no target, so only today, ruled by the habit as it is now, says how far it is.
  const amountOf = (item: DayHabit) => {
    const habit = stored.find((row) => row.id === item.habit.id);
    const amount = (value: number) =>
      amountText(value, item.habit.unit, habit?.currency ?? null, t, locale);
    return date === today && habit && item.habit.kind !== 'negative' && item.habit.unit !== 'yes_no'
      ? t('day.ofTarget', { total: amount(item.total_value), target: amount(habit.target) })
      : amount(item.total_value);
  };
  const done = habits.filter((h) => isMet(h.status)).length;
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
          const { status, labelKey } = dayMark({ ...item, date }, today);
          const label = t(`common:${labelKey}`);
          return (
            <ListRow
              leading={status ? <StatusControl status={status} label={label} /> : undefined}
              title={item.habit.title}
              description={item.total_value ? `${amountOf(item)} · ${label}` : label}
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
