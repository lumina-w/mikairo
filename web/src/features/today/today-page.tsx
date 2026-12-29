import {
  Banner,
  Button,
  CalendarBlockCard,
  type CalendarBlockCardLiveProps,
  HabitCardSkeleton,
  SkeletonRegion,
  Stack,
  SummaryCard,
  Text,
  WeekStrip,
  type WeekStripDay,
} from '@mikairo/ui';
import { CalendarCheck, Play, Plus, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { MainPage } from '@/app/layout/main-page';
import { useMe } from '@/features/account/use-me';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { branchesOf, nameIn } from '@/features/habits/habit-list/habit-groups';
import { CalendarConnectResult } from '@/features/integrations/calendar-connect-result';
import { InstallOffer } from '@/features/pwa/install-offer';
import { MissedReminders } from '@/features/today/missed-reminders';
import { TodaySavings } from '@/features/savings/today-savings';
import { TodayTasks } from '@/features/tasks/today-tasks';
import { type DayOnScreen, TodayHabitCard } from '@/features/today/today-habit-card';
import { TodayHabits } from '@/features/today/today-habits';
import { TodayLogSheet } from '@/features/today/today-log-sheet';
import { blocksInOrder } from '@/features/today/today-order';
import { TodaySection } from '@/features/today/today-section';
import {
  type Today,
  type TodayHabit,
  useLogActions,
  usePendingHabits,
  useToday,
} from '@/features/today/use-today';
import { TodayMeasures } from '@/features/vision/today-measures';
import { useWeek } from '@/features/calendar/use-week';
import {
  addDaysLocal,
  deviceTimeZone,
  formatLocalDate,
  isLocalDate,
  todayIn,
  type WeekStartDay,
} from '@/shared/lib/dates';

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

const capitalized = (text: string, locale: string) =>
  text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);

/**
 * `/today` (flow 08): the week, the day's summary, its calendar blocks and the habits to log.
 * `?date=` shows another day of the week in the same page.
 */
export function TodayPage() {
  const { t, i18n } = useTranslation(['today', 'habitForm', 'onboarding', 'habitDetail']);
  const locale = i18n.language;
  const navigate = useNavigate();
  const me = useMe();
  const timeZone = me.data?.timezone;
  const current = todayIn(timeZone ?? deviceTimeZone());
  const [params] = useSearchParams();
  const asked = params.get('date');
  const other = asked && isLocalDate(asked) && asked !== current ? asked : undefined;
  const today = useToday(other);
  const tree = useLifeTree();
  const pending = usePendingHabits();
  const week = useWeek(undefined);
  const date = today.data?.date;
  const { logQuantity, logServing, saveLog } = useLogActions(date);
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
    <Button type="button" icon={Plus} onClick={() => void navigate('/habits/new')}>
      {t('empty.cta')}
    </Button>
  );

  if (today.isError && !today.data)
    return (
      <MainPage {...header}>
        <Banner
          tone="error"
          title={t(other ? 'page.failedDay' : 'page.failedTitle')}
          dismissLabel={t('page.dismiss')}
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
  const when: DayOnScreen = !other
    ? 'today'
    : other < current
      ? 'past'
      : other === addDaysLocal(current, 1)
        ? 'tomorrow'
        : 'later';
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
        : t(`habitForm:create.frequency.${item.habit.frequency}`),
      // How far the month is, for every monthly habit (flow 23, step 2).
      horizon === 'month' && due > 0 ? t('card.month', { met, due }) : undefined,
    ]
      .filter(Boolean)
      .join(' · ');
  };

  const days: WeekStripDay[] = data.week_days.map((day) => {
    const name = formatLocalDate(day.date, locale, { weekday: 'long', day: 'numeric' });
    return {
      date: day.date,
      due: day.due,
      met: day.met,
      letter: formatLocalDate(day.date, locale, { weekday: 'narrow' }),
      number: formatLocalDate(day.date, locale, { day: 'numeric' }),
      label:
        day.due === 0
          ? t('week.dayFree', { day: name })
          : t('week.day', { day: name, met: day.met, due: day.due }),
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
  const toggle = (item: TodayHabit) =>
    void logQuantity(item, item.today.total_value > 0 ? -item.today.total_value : 1);

  const card = (item: TodayHabit, headingLevel: 3 | 4) => (
    <TodayHabitCard
      key={item.habit.id}
      item={item}
      meta={meta(item)}
      day={data.date}
      when={when}
      week={cells.get(item.habit.id)}
      headingLevel={headingLevel}
      notSynced={pending.has(item.habit.id)}
      onToggle={toggle}
      onServing={(next) => void logServing(next)}
      onOpenSheet={setSheetFor}
    />
  );

  const { summary } = data;
  const weekStartDay = (me.data?.week_start_day ?? 0) as WeekStartDay;
  return (
    <MainPage
      {...header}
      actions={create}
      {...(!other &&
      data.habits.length === 0 &&
      data.tasks.length === 0 &&
      data.undated_tasks.length === 0 &&
      data.savings.length === 0 &&
      data.measures.length === 0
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
            {data.habits.length > 0 && due.length === 0 ? (
              <Text as="p" tone="muted">
                {t(other ? 'page.nothingDueOther' : 'page.nothingDue')}
              </Text>
            ) : null}
            {summary.due === 0 ? null : (
              <SummaryCard
                icon={CalendarCheck}
                title={t('summary.label')}
                value={t('summary.title', { done: summary.met, total: summary.due })}
                detail={
                  summary.due > 0 && summary.met >= summary.due
                    ? t(other ? 'summary.allDoneOther' : 'summary.allDone')
                    : t(other ? 'summary.pendingOther' : 'summary.pending', {
                        count: summary.pending,
                      })
                }
              />
            )}
            {data.calendar_blocks.length ? (
              <TodaySection
                id="blocks"
                title={t(other ? 'blocks.titleOther' : 'blocks.title')}
                groups={[
                  {
                    key: 'blocks',
                    // The hour of the data, which also says which block is in progress.
                    items: blocksInOrder(data.calendar_blocks, today.dataUpdatedAt).map((block) => {
                      const live: CalendarBlockCardLiveProps = block.in_progress
                        ? { live: true, liveLabel: t('blocks.now') }
                        : {};
                      return (
                        <CalendarBlockCard
                          key={block.instance}
                          as="li"
                          title={block.title}
                          start={block.start_at}
                          end={block.end_at}
                          locale={locale}
                          {...(timeZone ? { timeZone } : {})}
                          habits={data.habits
                            .filter((item) => block.habits.includes(item.habit.id))
                            .map((item) => item.habit.title)
                            .join(' · ')}
                          {...live}
                          {...(block.in_progress
                            ? {
                                action: (
                                  <Button
                                    type="button"
                                    variant="primary"
                                    icon={Play}
                                    onClick={() => void navigate('/sessions')}
                                  >
                                    {t('card.startSession')}
                                  </Button>
                                ),
                              }
                            : {})}
                        />
                      );
                    }),
                  },
                ]}
              />
            ) : null}
            <TodayHabits
              id="build"
              title={t('sections.build')}
              habits={build}
              branches={branches}
              card={card}
            />
            <TodayHabits
              id="quit"
              title={t('sections.quit')}
              habits={quit}
              branches={branches}
              card={card}
            />
            <TodayTasks
              tasks={data.tasks}
              day={data.date}
              undated={data.undated_tasks}
              today={currentDate}
              timeZone={timeZone ?? deviceTimeZone()}
            />
            <TodaySavings savings={data.savings} clock={{ today: currentDate, weekStartDay }} />
            <TodayMeasures
              measures={data.measures}
              today={currentDate}
              weekStartDay={weekStartDay}
            />
          </>
        )}
      </Stack>
      {date ? (
        <TodayLogSheet
          item={sheetFor}
          day={date}
          today={currentDate}
          weekStartDay={me.data?.week_start_day ?? 0}
          onClose={() => setSheetFor(null)}
          onSave={(item, entry) => {
            setSheetFor(null);
            void saveLog(item, entry);
          }}
        />
      ) : null}
    </MainPage>
  );
}
