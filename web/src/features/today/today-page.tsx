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
import { Link, useNavigate } from 'react-router';
import { MainPage } from '@/app/layout/main-page';
import { useMe } from '@/features/account/use-me';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { branchesOf, nameIn } from '@/features/habits/habit-list/habit-groups';
import { CalendarConnectResult } from '@/features/integrations/calendar-connect-result';
import { InstallOffer } from '@/features/pwa/install-offer';
import { MissedReminders } from '@/features/today/missed-reminders';
import { TodaySavings } from '@/features/savings/today-savings';
import { TodayTasks } from '@/features/tasks/today-tasks';
import { TodayHabitCard } from '@/features/today/today-habit-card';
import { TodayLogSheet } from '@/features/today/today-log-sheet';
import {
  type Today,
  type TodayHabit,
  useLogActions,
  usePendingHabits,
  useToday,
} from '@/features/today/use-today';
import { TodayMeasures } from '@/features/vision/today-measures';
import { useWeek } from '@/features/calendar/use-week';
import { formatLocalDate, todayIn, type WeekStartDay } from '@/shared/lib/dates';

const longDate = { weekday: 'long', day: 'numeric', month: 'long' } as const;
const hourMinute = { hour: 'numeric', minute: '2-digit' } as const;

/** `/today` (flow 08): the week, the day's summary, today's calendar blocks and the habits to log. */
export function TodayPage() {
  const { t, i18n } = useTranslation(['today', 'habitForm', 'onboarding', 'habitDetail']);
  const locale = i18n.language;
  const navigate = useNavigate();
  const today = useToday();
  const me = useMe();
  const tree = useLifeTree();
  const pending = usePendingHabits();
  const week = useWeek(undefined);
  const date = today.data?.date;
  const { logQuantity, logServing, saveLog } = useLogActions(date);
  const [sheetFor, setSheetFor] = useState<TodayHabit | null>(null);
  const timeZone = me.data?.timezone;
  const header = {
    title: t('page.title'),
    description: formatLocalDate(
      date ?? todayIn(timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone),
      locale,
      longDate,
    ),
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
          title={t('page.failedTitle')}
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
        ? t('card.block', { range: blockTime(block.start_at, block.end_at) })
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
      link: <Link to={`/calendar/month/${day.date}`} />,
    };
  });

  // The week cells match only the week Today is in; another week (a stale cache) has no dots.
  const cells = new Map(
    week.data?.week.start === data.week.start
      ? week.data.habits.map((row) => [row.habit.id, row.cells] as const)
      : [],
  );
  const sorted = [...data.habits].sort((a, b) => a.priority - b.priority);
  const build = sorted.filter((item) => item.habit.kind !== 'negative');
  const quit = sorted.filter((item) => item.habit.kind === 'negative');
  const toggle = (item: TodayHabit) =>
    void logQuantity(item, item.today.total_value > 0 ? -item.today.total_value : 1);

  const list = (title: string, items: TodayHabit[]) =>
    items.length ? (
      <Stack as="section" gap={3}>
        <Text as="h2" variant="heading2">
          {title}
        </Text>
        <Stack as="ul" columns={2} gap={3}>
          {items.map((item) => (
            <TodayHabitCard
              key={item.habit.id}
              item={item}
              meta={meta(item)}
              today={data.date}
              week={cells.get(item.habit.id)}
              notSynced={pending.has(item.habit.id)}
              onToggle={toggle}
              onServing={(next) => void logServing(next)}
              onOpenSheet={setSheetFor}
            />
          ))}
        </Stack>
      </Stack>
    ) : null;

  const { summary } = data;
  const weekStartDay = (me.data?.week_start_day ?? 0) as WeekStartDay;
  return (
    <MainPage
      {...header}
      actions={create}
      {...(data.habits.length === 0 &&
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
        <MissedReminders habits={data.habits} timeZone={timeZone} onLog={setSheetFor} />
        <WeekStrip label={t('week.label')} days={days} today={data.date} />
        {data.habits.length === 0 ? null : (
          <SummaryCard
            icon={CalendarCheck}
            title={t('summary.label')}
            value={t('summary.title', { done: summary.met, total: summary.due })}
            detail={
              summary.due > 0 && summary.met >= summary.due
                ? t('summary.allDone')
                : t('summary.pending', { count: summary.pending })
            }
          />
        )}
        {data.calendar_blocks.length ? (
          <Stack as="section" gap={3}>
            <Text as="h2" variant="heading2">
              {t('blocks.title')}
            </Text>
            <Stack as="ul" gap={2}>
              {data.calendar_blocks.map((block) => {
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
              })}
            </Stack>
          </Stack>
        ) : null}
        {list(t('sections.build'), build)}
        {list(t('sections.quit'), quit)}
        <TodayTasks
          tasks={data.tasks}
          undated={data.undated_tasks}
          today={data.date}
          timeZone={timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone}
        />
        <TodaySavings savings={data.savings} clock={{ today: data.date, weekStartDay }} />
        <TodayMeasures measures={data.measures} today={data.date} weekStartDay={weekStartDay} />
      </Stack>
      {date ? (
        <TodayLogSheet
          item={sheetFor}
          today={date}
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
