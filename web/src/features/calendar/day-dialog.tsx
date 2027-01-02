import { CalendarDayDetail, Dialog, ListRow, PartsProvider, Stack, Tabs, Text } from '@mikairo/ui';
import { useQuery } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarDays, Pencil, Timer } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import type { OpenHabit } from '@/features/calendar/calendar-habit-detail';
import type { Mark } from '@/features/calendar/habit-mark';
import {
  dayResultOf,
  type Kind,
  kindOf,
  type LineDay,
  occurring,
  type PeriodLine,
} from '@/features/calendar/period-model';
import { type ResultHabit, ResultTable, ShareFigure } from '@/features/calendar/result-table';
import { shareText } from '@/features/calendar/share-text';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import { overlappingTitles } from '@/shared/lib/block-overlaps';
import { formatInstant, formatLocalDate, type LocalDate } from '@/shared/lib/dates';
import { dayStatusLabelKey } from '@/shared/lib/day-status';
import { capitalizeFirst, formatNumber } from '@/shared/lib/format';
import { dayMark } from '@/shared/lib/status-control';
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
type DayTab = 'habits' | 'other';

const DAY_COLUMNS = ['goalMet', 'minMet', 'missed', 'notCounted'] as const;
type DayColumn = (typeof DAY_COLUMNS)[number];

/** A day to open: whole, or only the part of it behind the percentage of a group. */
export interface DayTarget {
  date: LocalDate;
  /** The lines of the page for it, all of one kind. */
  lines: readonly PeriodLine[];
  /** The filters of the page leave something out of `lines`. */
  filtered: boolean;
  /** The group whose percentage was opened, such as an area: only its habits, with no tabs. */
  group?: string | undefined;
}

/**
 * The day of the week and of the month: its habits by result, and its blocks, sessions and logs in
 * another tab. The habits come from the page, so they show at once; what was logged and the other
 * tab wait for the day.
 */
export function DayDialog({
  target: { date, lines, filtered, group },
  kind,
  today,
  lastDay,
  onOpenHabit,
  onClose,
}: {
  target: DayTarget;
  /** The kind in view on the page. */
  kind: Kind;
  today: LocalDate;
  /** The last day a habit can be looked at: later ones only say what is scheduled. */
  lastDay: LocalDate;
  onOpenHabit: (habit: OpenHabit) => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['week', 'common', 'calendar', 'today']);
  const locale = i18n.language;
  const [tab, setTab] = useState<DayTab>('habits');
  const detail = useQuery({
    queryKey: queryKeys.views.day(date),
    queryFn: () => unwrap(api.GET('/calendar/days/{date}', { params: { path: { date } } })),
  });
  const shown = occurring(lines).flatMap(({ habit, days }) => {
    const day = days.find((item) => item.date === date);
    return day ? [{ habit, day }] : [];
  });
  const title = [
    capitalizeFirst(
      formatLocalDate(date, locale, { weekday: 'long', day: 'numeric', month: 'long' }).replace(
        ',',
        '',
      ),
      locale,
    ),
    t(`calendar:kinds.${kind}`),
    ...(group ? [group] : []),
  ].join(' · ');
  const text = shareText({ t, locale, today, date, name: group, lines });

  const habits =
    shown.length === 0 ? (
      <Text as="p" variant="bodySm" tone="muted">
        {filtered
          ? t('calendar:filters.empty')
          : t(kind === 'build' ? 'calendar:day.noBuild' : 'calendar:day.noQuit')}
      </Text>
    ) : (
      <DayHabits
        caption={title}
        date={date}
        today={today}
        group={group}
        shown={shown}
        logged={detail.data?.habits}
        failed={detail.isError}
        onOpenHabit={date <= lastDay ? onOpenHabit : undefined}
      />
    );
  return (
    // One table that scrolls whole, never split in pages.
    <PartsProvider words={undefined}>
      <Dialog open onClose={onClose} title={title} size="2xl" closeLabel={t('calendar:day.close')}>
        <Stack gap={3}>
          {text && shown.length > 0 ? (
            <ShareFigure
              figure={text.figure}
              how={t('calendar:share.how')}
              provisional={text.provisional}
            />
          ) : null}
          {group ? (
            habits
          ) : (
            <Tabs
              aria-label={t('calendar:day.tabs')}
              invalidLabel={t('calendar:tabs.invalid')}
              size="sm"
              value={tab}
              onValueChange={(value) => setTab(value as DayTab)}
              items={[
                { value: 'habits', label: t('calendar:day.habits'), panel: habits },
                {
                  value: 'other',
                  label: t('calendar:kinds.other'),
                  panel: detail.data ? (
                    <DayOthers
                      detail={detail.data}
                      kind={kind}
                      filtered={filtered}
                      shown={new Set(shown.map(({ habit }) => habit.id))}
                    />
                  ) : (
                    <Text variant="bodySm" tone="muted">
                      {t(detail.isError ? 'calendar:day.failed' : 'common:a11y.loading')}
                    </Text>
                  ),
                },
              ]}
            />
          )}
        </Stack>
      </Dialog>
    </PartsProvider>
  );
}

/** Every habit of the day by its result (R3, R4), with what was logged once the day is here. */
function DayHabits({
  caption,
  date,
  today,
  group,
  shown,
  logged,
  failed,
  onOpenHabit,
}: {
  caption: string;
  date: LocalDate;
  today: LocalDate;
  group: string | undefined;
  shown: readonly { habit: PeriodLine['habit']; day: LineDay }[];
  logged: readonly DayHabit[] | undefined;
  failed: boolean;
  onOpenHabit: ((habit: OpenHabit) => void) | undefined;
}) {
  const { t, i18n } = useTranslation(['calendar', 'common', 'habitDetail', 'onboarding']);
  const locale = i18n.language;
  const stored = useLiveQuery(() => db.habits.toArray(), [], []);

  // The day carries no target, so only today, ruled by the habit as it is now, says how far it is.
  const amountOf = (item: DayHabit | undefined) => {
    if (!item?.total_value) return undefined;
    const habit = stored.find((row) => row.id === item.habit.id);
    const amount = (value: number) =>
      amountText(value, item.habit.unit, habit?.currency ?? null, t, locale);
    return date === today && habit && item.habit.kind !== 'negative' && item.habit.unit !== 'yes_no'
      ? t('day.ofTarget', { total: amount(item.total_value), target: amount(habit.target) })
      : amount(item.total_value);
  };

  const columns: Record<DayColumn, { mark: Mark; habits: ResultHabit[] }> = {
    goalMet: { mark: { status: 'goal-met' }, habits: [] },
    minMet: { mark: { status: 'min-met' }, habits: [] },
    missed: { mark: { status: 'missed' }, habits: [] },
    notCounted: { mark: { type: 'unscheduled' }, habits: [] },
  };
  for (const { habit, day } of shown) {
    const item = logged?.find((entry) => entry.habit.id === habit.id);
    const value = item?.total_value ?? day.value ?? 0;
    const mark = dayMark(
      { date, status: day.status, total_value: value, times_result: day.timesResult },
      today,
      habit.kind,
    );
    const result = dayResultOf(day);
    const place = (): [DayColumn, string | undefined] => {
      switch (result) {
        case 'met':
          if (mark.status === 'goal-met') return ['goalMet', undefined];
          return [
            'minMet',
            mark.status === 'protected' ? t(`common:${dayStatusLabelKey.protected}`) : undefined,
          ];
        case 'missed':
          if (mark.status === 'over-limit') return ['missed', t('share.overLimit')];
          // Logged under the minimum, it is missed that day although its mark is not the X.
          return ['missed', mark.status === 'in-progress' ? t('share.short') : undefined];
        case 'open':
          if (date > today) return ['notCounted', t('common:status.scheduled')];
          return [
            'notCounted',
            mark.status === 'in-progress' ? t('common:status.inProgress') : t('share.waiting'),
          ];
        default:
          return [
            'notCounted',
            value > 0 || day.status === 'logged'
              ? t('share.outside')
              : t(`common:${dayStatusLabelKey[result === 'free' ? 'empty' : 'not_due']}`),
          ];
      }
    };
    const [column, why] = place();
    columns[column].habits.push({
      habit,
      note: [amountOf(item), why].filter(Boolean).join(' · '),
      onSelect: onOpenHabit && (() => onOpenHabit({ id: habit.id, title: habit.title, day: date })),
    });
  }
  return (
    <Stack gap={2}>
      <ResultTable
        caption={caption}
        group={group}
        columns={DAY_COLUMNS.map((id) => ({
          id,
          name: t(`share.columns.${id}`),
          ...columns[id],
        }))}
      />
      {failed ? (
        <Text as="p" tone="muted" variant="caption">
          {t('day.amountsFailed')}
        </Text>
      ) : null}
    </Stack>
  );
}

/** The blocks, sessions and logs of the day, those of the habits of the kind in view. */
function DayOthers({
  detail: { date, habits: every, events: everyEvent },
  kind,
  filtered,
  shown,
}: {
  detail: CalendarDay;
  kind: Kind;
  filtered: boolean;
  /** The habits of the page on that day, by id. */
  shown: ReadonlySet<string>;
}) {
  const { t, i18n } = useTranslation(['calendar', 'common', 'habitDetail']);
  const me = useMe();
  const locale = i18n.language;
  const timezone = me.data?.timezone ?? 'UTC';

  const habits = every.filter(({ habit }) => shown.has(habit.id));
  const otherKind = new Set(
    every.filter(({ habit }) => kindOf(habit) !== kind).map(({ habit }) => habit.id),
  );
  // A block of no habit belongs to both kinds, but to no filter.
  const events = everyEvent.filter(({ linked_habits: linked }) =>
    filtered
      ? linked.some((id) => shown.has(id))
      : linked.length === 0 || linked.some((id) => !otherKind.has(id)),
  );
  const clock = (instant: string) =>
    formatInstant(instant, timezone, locale, { hour: 'numeric', minute: '2-digit' });
  const titleList = new Intl.ListFormat(locale, { type: 'conjunction' });
  const overlapNotice = (event: DayEvent) => {
    const overlaps = overlappingTitles(event, everyEvent);
    return overlaps.length > 0
      ? t('common:blockOverlap', { titles: titleList.format(overlaps) })
      : undefined;
  };
  const logs: DayEntry[] = habits.flatMap((item) =>
    item.logs.map((log) => ({
      id: log.id,
      manual: log.source === 'manual',
      title: `${item.habit.title} · ${formatNumber(log.value, locale)}`,
      time: clock(log.client_created_at),
      source: t(`habitDetail:page.source.${log.source}`),
    })),
  );
  const sessions: DayEntry[] = habits.flatMap((item) =>
    item.sessions.map((session) => ({
      id: session.id,
      manual: false,
      title: `${item.habit.title} · ${t('day.minutes', { count: Math.round(session.focused_seconds / 60) })}`,
      time: session.ended_at
        ? `${clock(session.started_at)}–${clock(session.ended_at)}`
        : clock(session.started_at),
      source: t('day.session'),
    })),
  );
  const entriesSection = (title: string, items: DayEntry[]) => ({
    title,
    emptyLabel: t('day.noOther'),
    items,
    getKey: (entry: DayEntry) => entry.id,
    renderItem: (entry: DayEntry) => (
      <ListRow
        icon={entry.manual ? Pencil : Timer}
        title={entry.title}
        description={entry.time}
        value={entry.source}
      />
    ),
  });

  if (events.length + sessions.length + logs.length === 0)
    return (
      <Text variant="bodySm" tone="muted">
        {t('day.noOther')}
      </Text>
    );
  return (
    <CalendarDayDetail<DayHabit, DayEntry, DayEvent, DayEntry>
      date={date}
      locale={locale}
      showHeading={false}
      columns={2}
      {...(events.length > 0
        ? {
            blocks: {
              title: t('day.blocks'),
              emptyLabel: t('day.noBlocks'),
              items: events,
              getKey: (event: DayEvent) => event.id,
              renderItem: (event: DayEvent) => (
                <ListRow
                  icon={CalendarDays}
                  title={event.title}
                  description={overlapNotice(event)}
                  value={`${clock(event.start_at)}–${clock(event.end_at)}`}
                />
              ),
            },
          }
        : {})}
      {...(sessions.length > 0 ? { sessions: entriesSection(t('day.sessions'), sessions) } : {})}
      {...(logs.length > 0 ? { logs: entriesSection(t('day.logsOnly'), logs) } : {})}
    />
  );
}
