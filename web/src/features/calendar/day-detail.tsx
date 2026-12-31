import {
  CalendarDayDetail,
  type CalendarDayDetailSection,
  Dialog,
  ListRow,
  SelectField,
  Stack,
  StatusControl,
  Tabs,
  Text,
  WeekTableMark,
} from '@mikairo/ui';
import { useQuery } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarDays, Pencil, Timer } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import type { OpenHabit } from '@/features/calendar/calendar-habit-detail';
import {
  dayResultOf,
  type HabitSummary,
  type Kind,
  kindOf,
  type PeriodLine,
} from '@/features/calendar/period-model';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { nameIn } from '@/features/habits/habit-list/habit-groups';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import { overlappingTitles } from '@/shared/lib/block-overlaps';
import { formatInstant, formatLocalDate, type LocalDate, todayIn } from '@/shared/lib/dates';
import { capitalizeFirst, formatNumber, formatPercent } from '@/shared/lib/format';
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
type DayTab = Kind | 'other';

const ALL = 'all';

/**
 * The whole day (5b) over the week or the month: the habits to build, those to quit, and the
 * blocks, sessions and logs, each in its tab. The filters of the page stay on.
 */
export function DayDialog({
  date,
  lastDay,
  lines,
  filtered,
  includes,
  onOpenHabit,
  onClose,
}: {
  date: LocalDate;
  /** The last day a habit can be looked at: later ones only say what is scheduled. */
  lastDay: LocalDate;
  /** The lines of the period, which say how a day of an "X times" habit counts. */
  lines: readonly PeriodLine[];
  filtered: boolean;
  includes: (habit: HabitSummary) => boolean;
  onOpenHabit: (habit: OpenHabit) => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['calendar', 'common']);
  const locale = i18n.language;
  const detail = useQuery({
    queryKey: queryKeys.views.day(date),
    queryFn: () => unwrap(api.GET('/calendar/days/{date}', { params: { path: { date } } })),
  });
  return (
    <Dialog
      open
      onClose={onClose}
      title={capitalizeFirst(
        formatLocalDate(date, locale, { weekday: 'long', day: 'numeric', month: 'long' }),
        locale,
      )}
      closeLabel={t('day.close')}
    >
      {detail.data ? (
        <DayParts
          detail={detail.data}
          lines={lines}
          filtered={filtered}
          includes={includes}
          onOpenHabit={date <= lastDay ? onOpenHabit : undefined}
        />
      ) : (
        <Text variant="bodySm" tone="muted">
          {t(detail.isError ? 'day.failed' : 'common:a11y.loading')}
        </Text>
      )}
    </Dialog>
  );
}

function DayParts({
  detail: { date, habits: every, events: everyEvent },
  lines,
  filtered,
  includes,
  onOpenHabit,
}: {
  detail: CalendarDay;
  lines: readonly PeriodLine[];
  filtered: boolean;
  includes: (habit: HabitSummary) => boolean;
  onOpenHabit: ((habit: OpenHabit) => void) | undefined;
}) {
  const { t, i18n } = useTranslation(['calendar', 'common', 'habitDetail', 'onboarding']);
  const me = useMe();
  const locale = i18n.language;
  const timezone = me.data?.timezone ?? 'UTC';
  const today = todayIn(timezone);
  const tree = useLifeTree();
  const stored = useLiveQuery(() => db.habits.toArray(), [], []);
  const [category, setCategory] = useState(ALL);

  const habits = every.filter(({ habit }) => includes(habit));
  const ids = new Set(habits.map(({ habit }) => habit.id));
  const events = filtered
    ? everyEvent.filter((event) => event.linked_habits.some((id) => ids.has(id)))
    : everyEvent;
  const ofTab = (kind: Kind) => habits.filter(({ habit }) => kindOf(habit) === kind);
  const [tab, setTab] = useState<DayTab>(() =>
    ofTab('build').length > 0 ? 'build' : ofTab('quit').length > 0 ? 'quit' : 'other',
  );

  const timesResultOf = ({ habit }: DayHabit) =>
    lines.find((line) => line.habit.id === habit.id)?.days.find((day) => day.date === date)
      ?.timesResult ?? null;
  // The day carries no target, so only today, ruled by the habit as it is now, says how far it is.
  const amountOf = (item: DayHabit) => {
    const habit = stored.find((row) => row.id === item.habit.id);
    const amount = (value: number) =>
      amountText(value, item.habit.unit, habit?.currency ?? null, t, locale);
    return date === today && habit && item.habit.kind !== 'negative' && item.habit.unit !== 'yes_no'
      ? t('day.ofTarget', { total: amount(item.total_value), target: amount(habit.target) })
      : amount(item.total_value);
  };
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

  const categoryNames = new Map(
    (tree.data ?? []).flatMap((area) =>
      area.categories.map((node) => [node.key, nameIn(node, locale)] as const),
    ),
  );
  const habitsPanel = (kind: Kind) => {
    const all = ofTab(kind);
    const categories = [...new Set(all.map(({ habit }) => habit.category))]
      .map((value) => ({ value, label: categoryNames.get(value) ?? value }))
      .sort((a, b) => a.label.localeCompare(b.label, locale));
    const chosen = categories.some(({ value }) => value === category) ? category : ALL;
    const shown = all.filter(({ habit }) => chosen === ALL || habit.category === chosen);
    // The same days as the table and the grid: one with no result yet, or not due, does not count.
    const results = shown.map((item) =>
      dayResultOf({ status: item.status, timesResult: timesResultOf(item) }),
    );
    const done = results.filter((result) => result === 'met').length;
    const closed = done + results.filter((result) => result === 'missed').length;
    const section: CalendarDayDetailSection<DayHabit> = {
      title: t(`kinds.${kind}`),
      hideTitle: true,
      emptyLabel: t(kind === 'build' ? 'day.noBuild' : 'day.noQuit'),
      items: shown,
      getKey: (item) => item.habit.id,
      renderItem: (item) => {
        const {
          status,
          type = 'unscheduled',
          labelKey,
        } = dayMark({ ...item, date, times_result: timesResultOf(item) }, today);
        const label = t(`common:${labelKey}`);
        const row = {
          leading: status ? (
            <StatusControl status={status} label={label} />
          ) : type === 'free' ? (
            <WeekTableMark type={type} label={label} text={label} />
          ) : (
            <WeekTableMark type={type} label={label} />
          ),
          title: item.habit.title,
          // The mark of a free day is already its word.
          ...(type === 'free' && !status
            ? {}
            : { description: item.total_value ? `${amountOf(item)} · ${label}` : label }),
        };
        return onOpenHabit ? (
          <ListRow
            {...row}
            control="chevron"
            onClick={() => onOpenHabit({ id: item.habit.id, title: item.habit.title, day: date })}
          />
        ) : (
          <ListRow {...row} />
        );
      },
    };
    return (
      <Stack gap={3}>
        {categories.length > 1 ? (
          <SelectField
            label={t('day.category')}
            labels={{ empty: t('day.allCategories') }}
            placeholder={t('day.allCategories')}
            options={[{ value: ALL, label: t('day.allCategories') }, ...categories]}
            value={chosen}
            onValueChange={setCategory}
          />
        ) : null}
        <CalendarDayDetail
          date={date}
          locale={locale}
          showHeading={false}
          columns={2}
          {...(closed > 0
            ? {
                summary: t('day.summary', {
                  done,
                  total: closed,
                  percent: formatPercent(done / closed, locale),
                }),
              }
            : {})}
          habits={section}
        />
      </Stack>
    );
  };

  const entryRow = (entry: DayEntry) => (
    <ListRow
      icon={entry.manual ? Pencil : Timer}
      title={entry.title}
      description={entry.time}
      value={entry.source}
    />
  );
  const entriesSection = (title: string, items: DayEntry[]) => ({
    title,
    emptyLabel: t('day.noOther'),
    items,
    getKey: (entry: DayEntry) => entry.id,
    renderItem: entryRow,
  });
  const other =
    events.length + sessions.length + logs.length === 0 ? (
      <Text variant="bodySm" tone="muted">
        {t('day.noOther')}
      </Text>
    ) : (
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

  return (
    <Tabs
      aria-label={t('kinds.label')}
      invalidLabel={t('tabs.invalid')}
      size="sm"
      keepInParts
      value={tab}
      onValueChange={(value) => setTab(value as DayTab)}
      items={[
        { value: 'build', label: t('kinds.build'), panel: habitsPanel('build') },
        { value: 'quit', label: t('kinds.quit'), panel: habitsPanel('quit') },
        { value: 'other', label: t('kinds.other'), panel: other },
      ]}
    />
  );
}
