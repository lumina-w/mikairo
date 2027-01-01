import {
  Banner,
  Button,
  HabitCardSkeleton,
  SkeletonRegion,
  Stack,
  SummaryCard,
  Text,
  WeekStrip,
  type WeekStripDay,
  toast,
} from '@mikairo/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { MainPage } from '@/app/layout/main-page';
import { useMe } from '@/features/account/use-me';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { branchesOf, nameIn } from '@/features/habits/habit-list/habit-groups';
import { CalendarConnectResult } from '@/features/integrations/calendar-connect-result';
import { InstallOffer } from '@/features/pwa/install-offer';
import { dayBreakdown, daySummary, unansweredIn } from '@/features/today/day-progress';
import { MissedReminders } from '@/features/today/missed-reminders';
import {
  createOrganizeMemory,
  OrganizeMemoryContext,
} from '@/features/today/organize/organize-memory';
import { TodaySavings } from '@/features/savings/today-savings';
import { TodayTasks } from '@/features/tasks/today-tasks';
import { TodayBlocks } from '@/features/today/today-blocks';
import { type DayOnScreen, TodayHabitCard } from '@/features/today/today-habit-card';
import { canGoAside, useHabitsAside } from '@/features/today/habits-aside';
import { type HabitsView, TodayHabits } from '@/features/today/today-habits';
import { TodayLogSheet } from '@/features/today/today-log-sheet';
import { TodayTimer } from '@/features/today/today-timer';
import { TodaySectionMenu, TodaySections } from '@/features/today/today-section-menu';
import {
  type Today,
  type TodayHabit,
  useLogActions,
  usePendingHabits,
  useToday,
} from '@/features/today/use-today';
import { TodayMeasures } from '@/features/vision/today-measures';
import { useWeek } from '@/features/calendar/use-week';
import { queryKeys } from '@/shared/api/query-keys';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import {
  deviceTimeZone,
  formatLocalDate,
  isLocalDate,
  todayIn,
  weekRuleOf,
} from '@/shared/lib/dates';
import { formatPercent } from '@/shared/lib/format';

const longDate = { weekday: 'long', day: 'numeric', month: 'long' } as const;
const hourMinute = { hour: 'numeric', minute: '2-digit' } as const;

/** The days between two local dates, negative when `date` is before `from`. */
const daysFrom = (from: string, date: string) =>
  Math.round((Date.parse(date) - Date.parse(from)) / 86_400_000);

/** Whether a habit has a place on the day: it is due, it has a block or a list, or it was logged. */
const onTheDay = ({ is_due_today: due, today, calendar_block: block, routine }: TodayHabit) =>
  due ||
  today.logs_count > 0 ||
  today.total_value > 0 ||
  (today.focused_minutes ?? 0) > 0 ||
  block !== null ||
  routine !== null;

/** How a day stands against the current one; the day before stays as it was while another loads. */
const dayOnScreen = (date: string, current: string, loading: boolean): DayOnScreen =>
  date === current || loading ? 'today' : date < current ? 'past' : 'later';

const capitalized = (text: string, locale: string) =>
  text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);

/**
 * `/today` (flow 08): the day's summary, the week, its calendar blocks and the habits to log.
 * `?date=` shows another day of the week in the same page.
 */
export function TodayPage() {
  // The filters of each section outlive the skeleton of another day (flow 08).
  const [memory] = useState(createOrganizeMemory);
  return (
    <TodaySections>
      <OrganizeMemoryContext value={memory}>
        <TodayView />
      </OrganizeMemoryContext>
    </TodaySections>
  );
}

function TodayView() {
  const { t, i18n } = useTranslation(['today', 'habitForm', 'onboarding', 'habitDetail']);
  const locale = i18n.language;
  const openForm = useOpenForm();
  const me = useMe();
  const timeZone = me.data?.timezone;
  const current = todayIn(timeZone ?? deviceTimeZone());
  const [params] = useSearchParams();
  const asked = params.get('date');
  const other = asked && isLocalDate(asked) && asked !== current ? asked : undefined;
  const today = useToday(other);
  const client = useQueryClient();
  const tree = useLifeTree();
  const pending = usePendingHabits();
  const week = useWeek(undefined);
  const date = today.data?.date;
  const { logServing, removeLog, saveLog } = useLogActions(date);
  const when: DayOnScreen = dayOnScreen(date ?? current, current, today.isPlaceholderData);
  const { isAside, setAside } = useHabitsAside(date ?? current, when);
  const [sheetFor, setSheetFor] = useState<TodayHabit | null>(null);
  const header = other
    ? {
        title: t('page.day', {
          weekday: capitalized(formatLocalDate(other, locale, { weekday: 'long' }), locale),
          date: formatLocalDate(other, locale, { day: 'numeric', month: 'long' }),
        }),
        description: capitalized(
          new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(
            daysFrom(current, other),
            'day',
          ),
          locale,
        ),
      }
    : {
        title: t('page.title'),
        description: formatLocalDate(date ?? current, locale, longDate),
      };
  const create = (
    <Button type="button" icon={Plus} onClick={() => openForm('/habits/new')}>
      {t('empty.cta')}
    </Button>
  );

  if (today.isError && !today.data)
    return (
      <MainPage {...header}>
        <Banner
          tone="error"
          title={t(other ? 'page.failedDay' : 'page.failedTitle')}
          action={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              onClick={() => void today.refetch()}
            >
              {t('page.retry')}
            </Button>
          }
        >
          {t('page.failed')}
        </Banner>
      </MainPage>
    );

  if (!today.data)
    return (
      <MainPage {...header}>
        <SkeletonRegion label={t('page.loading')}>
          <HabitCardSkeleton />
          <HabitCardSkeleton />
        </SkeletonRegion>
      </MainPage>
    );

  const data: Today = today.data;
  // The strip stays while another day loads; the day before never shows under the new title.
  const loading = today.isPlaceholderData;
  // The cached view may be from before midnight: it is still the day it says.
  const currentDate = other ? current : data.date;
  const branches = branchesOf(tree.data ?? []);
  const blockTime = (start: string, end: string) =>
    new Intl.DateTimeFormat(locale, { ...hourMinute, timeZone }).formatRange(
      new Date(start),
      new Date(end),
    );
  const meta = (item: TodayHabit) => {
    const branch = branches.get(item.habit.subcategory);
    const block = item.calendar_block;
    const { horizon, met_occurrences: met, due_occurrences: due } = item.period;
    return [
      branch ? nameIn(branch.subcategory, locale) : undefined,
      block
        ? t(other ? 'card.blockOther' : 'card.block', {
            range: blockTime(block.start_at, block.end_at),
          })
        : undefined,
      // How far the month is, for every monthly habit (flow 23, step 2).
      horizon === 'month' && due > 0 ? t('card.month', { met, due }) : undefined,
    ]
      .filter(Boolean)
      .join(' · ');
  };

  // The summary of a past day is final; today and the days ahead may still change.
  const closed = when === 'past';
  // The week counts today as the API does, so the answers that are missing come off here too.
  const currentDay = other ? client.getQueryData<Today>(queryKeys.views.today()) : data;
  const days: WeekStripDay[] = data.week_days.map((day) => {
    const met =
      currentDay && day.date === currentDate && currentDay.date === currentDate
        ? Math.max(day.met - unansweredIn(currentDay, false), 0)
        : day.met;
    const name = formatLocalDate(day.date, locale, { weekday: 'long', day: 'numeric' });
    return {
      date: day.date,
      due: day.due,
      met,
      letter: formatLocalDate(day.date, locale, { weekday: 'narrow' }),
      number: formatLocalDate(day.date, locale, { day: 'numeric' }),
      label:
        day.due === 0
          ? t('week.dayFree', { day: name })
          : t('week.day', { day: name, met, due: day.due }),
      link: <Link to={day.date === currentDate ? '/today' : `/today?date=${day.date}`} />,
    };
  });

  // The week cells match only the week Today is in; another week (a stale cache) has no dots.
  const cells = new Map(
    week.data?.week.start === data.week.start
      ? week.data.habits.map((row) => [row.habit.id, row.cells] as const)
      : [],
  );
  const due = data.habits.filter(onTheDay);
  const build = due.filter((item) => item.habit.kind !== 'negative');
  const quit = due.filter((item) => item.habit.kind === 'negative');
  const habit = (item: TodayHabit, view: HabitsView, headingLevel: 3 | 4) => (
    <TodayHabitCard
      key={item.habit.id}
      item={item}
      meta={meta(item)}
      day={data.date}
      when={when}
      week={cells.get(item.habit.id)}
      headingLevel={headingLevel}
      view={view}
      notSynced={pending.has(item.habit.id)}
      {...(canGoAside(item, when)
        ? { aside: { on: isAside(item), set: (on: boolean) => setAside(item.habit.id, on) } }
        : {})}
      onServing={(next) => void logServing(next)}
      onOpenSheet={setSheetFor}
    />
  );

  const weekRule = weekRuleOf(me.data);
  const summary = daySummary(data, closed);
  const allMet = summary.met >= summary.due;
  const metShare = summary.due === 0 ? 0 : summary.met / summary.due;
  // While another day loads, the week says whether it will have a summary, so the strip stays put.
  const dayDue = loading
    ? (data.week_days.find((day) => day.date === (other ?? current))?.due ?? summary.due)
    : summary.due;
  const groupLabels = {
    build: t('sections.build'),
    quit: t('sections.quit'),
    tasks: t('summary.tasks'),
  };
  const nothingYet =
    !other &&
    data.habits.length === 0 &&
    data.tasks.length === 0 &&
    data.undated_tasks.length === 0 &&
    data.savings.length === 0 &&
    data.measures.length === 0;
  return (
    <MainPage
      {...header}
      sectionMenu={<TodaySectionMenu />}
      actions={create}
      {...(nothingYet
        ? {
            emptyState: {
              illustration: 'empty-today',
              title: t('empty.title'),
              children: t('empty.body'),
              action: create,
            },
          }
        : {})}
    >
      <Stack gap={6}>
        <CalendarConnectResult returnTo="today" />
        <InstallOffer />
        {other ? null : (
          <MissedReminders habits={data.habits} timeZone={timeZone} onLog={setSheetFor} />
        )}
        {dayDue === 0 ? null : (
          // While `loading` the card draws no figure: these are still those of the day before.
          <SummaryCard
            loading={loading}
            headingLevel={2}
            title={t('summary.label')}
            value={t('summary.title', { done: summary.met, total: summary.due })}
            detail={
              allMet
                ? t(other ? 'summary.allDoneOther' : 'summary.allDone')
                : t(other ? 'summary.pendingOther' : 'summary.pending', {
                    count: summary.pending,
                  })
            }
            progress={{
              value: metShare,
              text: formatPercent(metShare, locale),
            }}
            breakdown={dayBreakdown(data, closed).map(({ id, done, total }) => ({
              id,
              done,
              total,
              label: groupLabels[id],
              valueText: t('sections.progress', { done, total }),
            }))}
          />
        )}
        <WeekStrip
          label={t('week.label')}
          days={days}
          today={currentDate}
          selected={other ?? currentDate}
        />
        {loading ? (
          <SkeletonRegion label={t('page.loadingDay')}>
            <HabitCardSkeleton />
            <HabitCardSkeleton />
          </SkeletonRegion>
        ) : (
          <>
            {due.length === 0 && !nothingYet ? (
              <Text as="p" tone="muted">
                {t(other ? 'page.nothingDueOther' : 'page.nothingDue')}
              </Text>
            ) : null}
            <TodayBlocks
              blocks={data.calendar_blocks}
              habits={data.habits}
              when={when}
              readAt={today.dataUpdatedAt}
              timeZone={timeZone ?? deviceTimeZone()}
            />
            <TodayHabits
              id="build"
              title={t('sections.build')}
              habits={build}
              branches={branches}
              day={data.date}
              closed={closed}
              isAside={isAside}
              habit={habit}
            />
            <TodayHabits
              id="quit"
              title={t('sections.quit')}
              habits={quit}
              branches={branches}
              day={data.date}
              closed={closed}
              isAside={isAside}
              habit={habit}
            />
            <TodayTasks
              tasks={data.tasks}
              day={data.date}
              undated={data.undated_tasks}
              today={currentDate}
              timeZone={timeZone ?? deviceTimeZone()}
            />
            <TodaySavings
              savings={data.savings}
              clock={{ today: currentDate, weekRule }}
              when={when}
            />
            <TodayMeasures
              measures={data.measures}
              today={currentDate}
              weekRule={weekRule}
              when={when}
            />
          </>
        )}
      </Stack>
      {date ? (
        <TodayLogSheet
          item={
            sheetFor &&
            (data.habits.find(({ habit }) => habit.id === sheetFor.habit.id) ?? sheetFor)
          }
          day={date}
          today={currentDate}
          timeZone={timeZone ?? deviceTimeZone()}
          onClose={() => setSheetFor(null)}
          onSave={(item, entry, edited) => {
            setSheetFor(null);
            void saveLog(item, entry, edited);
          }}
          onDelete={(item, log) => {
            removeLog(item, log).then(
              () => toast(t('sheet.logs.deleted')),
              () => toast(t('sheet.logs.deleteFailed'), { tone: 'info' }),
            );
          }}
        />
      ) : null}
      <TodayTimer />
    </MainPage>
  );
}
