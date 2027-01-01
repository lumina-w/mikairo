import {
  Button,
  EmptyState,
  HabitCardSkeleton,
  HabitLogRowAction,
  SkeletonRegion,
  Stack,
  Tabs,
  toast,
} from '@mikairo/ui';
import { ArrowUp, Plus, Timer, X } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { MainPage } from '@/app/layout/main-page';
import { useMe } from '@/features/account/use-me';
import { useWeek } from '@/features/calendar/use-week';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { branchesOf, nameIn } from '@/features/habits/habit-list/habit-groups';
import { disabledBy } from '@/features/stopwatch/disabled-by';
import { RegisterTimeDialog } from '@/features/stopwatch/register-time-dialog';
import { startBlock } from '@/features/stopwatch/start-block';
import { StopwatchSummary } from '@/features/stopwatch/stopwatch-summary';
import { withoutProgress } from '@/features/stopwatch/timed-items';
import { TimeHistory } from '@/features/stopwatch/time-history';
import { timedLogsOf, totalMinutes } from '@/features/stopwatch/timed-logs';
import { TodayTimes } from '@/features/stopwatch/today-times';
import { usePastTimes } from '@/features/stopwatch/use-past-times';
import { useTimedHabits } from '@/features/stopwatch/use-stopwatch';
import { useStopwatchRun } from '@/features/stopwatch/use-stopwatch-run';
import { TodayHabitCard } from '@/features/today/today-habit-card';
import { type HabitsView, TodayHabits } from '@/features/today/today-habits';
import { TodayLogSheet } from '@/features/today/today-log-sheet';
import { TodayTimer } from '@/features/today/today-timer';
import {
  type TodayHabit,
  useLocalLogs,
  useLogActions,
  usePendingHabits,
  useToday,
} from '@/features/today/use-today';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { deviceTimeZone, todayIn } from '@/shared/lib/dates';

/** The first tab is the one of the address without `?view=`. */
const TABS = ['stopwatch', 'past'] as const;

/**
 * The stopwatch (flow 09), in two tabs: Stopwatch and History (`?view=past`), the times of the days
 * before. The first has the sum of the day, the free habits counted in minutes by area and
 * category, as Today shows them, and the times of today. The time shows only for a picked habit or
 * an open run, over the list. "Log time" picks the habit in a dialog and times it or logs minutes
 * already done. The run lives in Dexie and the outbox, so it keeps its time with the app closed or
 * offline.
 */
export function StopwatchPage() {
  const { t, i18n } = useTranslation(['stopwatch', 'today', 'onboarding']);
  const locale = i18n.language;
  const openForm = useOpenForm();
  const [params, setParams] = useSearchParams();
  const tab = params.get('view') === 'past' ? 'past' : 'stopwatch';
  const tree = useLifeTree();
  const timeZone = useMe().data?.timezone ?? deviceTimeZone();
  const localToday = todayIn(timeZone);
  const today = useToday();
  const week = useWeek(undefined);
  const pending = usePendingHabits();
  const logs = useLocalLogs(localToday);
  const { logServing, removeLog, saveLog } = useLogActions(localToday);
  const habits = useTimedHabits();
  const past = usePastTimes(localToday);
  const [picked, setPicked] = useState<string | undefined>(params.get('habit') ?? undefined);
  const [registering, setRegistering] = useState(false);
  const [sheetFor, setSheetFor] = useState<TodayHabit | null>(null);
  const timerId = useId();
  const [asked, setAsked] = useState(0);
  const clear = () => setPicked(undefined);
  const {
    run,
    habit: timed,
    start,
    panel,
    overlays,
  } = useStopwatchRun({
    picked: habits?.find((item) => item.id === picked),
    onSaved: clear,
    onDiscarded: clear,
  });

  // The time is over the list: a habit picked further down brings the person to its first button.
  useEffect(() => {
    if (asked > 0) document.getElementById(timerId)?.querySelector('button')?.focus();
  }, [asked, timerId]);
  const goToTimer = () => setAsked((count) => count + 1);

  const goTo = (next: string) => {
    const moved = new URLSearchParams(params);
    if (next === 'past') moved.set('view', next);
    else moved.delete('view');
    setParams(moved, { replace: true });
  };

  if (run === undefined || habits === undefined || past === undefined || today.isLoading) {
    return (
      <MainPage title={t('page.title')} description={t('page.description')}>
        <SkeletonRegion label={t('page.loading')}>
          <HabitCardSkeleton />
          <HabitCardSkeleton />
        </SkeletonRegion>
      </MainPage>
    );
  }

  const nothingToTime = !run && habits.length === 0;
  const emptyState = {
    illustration: 'empty-sessions',
    title: t('empty.title'),
    children: t('empty.body'),
    action: (
      <Button type="button" icon={Plus} onClick={() => openForm('/habits/new')}>
        {t('empty.action')}
      </Button>
    ),
  } as const;
  // The habits once timed may be archived now: their times stay in the history.
  if (nothingToTime && past.length === 0) {
    return (
      <MainPage
        title={t('page.title')}
        description={t('page.description')}
        emptyState={emptyState}
      />
    );
  }

  const branches = branchesOf(tree.data ?? []);
  // A cached Today may be from another day, whose progress is not the one of today.
  const data = today.data?.date === localToday ? today.data : undefined;
  const items = habits.map(
    (habit) =>
      data?.habits.find((item) => item.habit.id === habit.id) ??
      withoutProgress(habit, branches.get(habit.subcategory), localToday),
  );
  const cells = new Map(
    data && week.data?.week.start === data.week.start
      ? week.data.habits.map((row) => [row.habit.id, row.cells] as const)
      : [],
  );
  const times = timedLogsOf(habits, logs);
  const metaOf = ({ habit, period }: TodayHabit) => {
    const branch = branches.get(habit.subcategory);
    const { horizon, met_occurrences: met, due_occurrences: due } = period;
    return [
      branch ? nameIn(branch.subcategory, locale) : undefined,
      horizon === 'month' && due > 0 ? t('today:card.month', { met, due }) : undefined,
    ]
      .filter(Boolean)
      .join(' · ');
  };
  const blockOf = (habit: Pick<TodayHabit['habit'], 'id' | 'repeatable' | 'start_date'>) =>
    startBlock(
      habit,
      { today: localToday, logged: logs.some((log) => log.habit === habit.id) },
      t,
      locale,
    );
  const running = run ? t('card.running', { habit: timed?.title ?? '' }) : undefined;

  const actionOf = ({ habit }: TodayHabit, view: HabitsView) => {
    const measuring = run?.habit === habit.id;
    const open = !run && picked === habit.id;
    const label = t(measuring ? 'card.view' : open ? 'card.hide' : 'card.pick');
    const reason = measuring || open ? undefined : (running ?? blockOf(habit));
    const variant = measuring || open ? 'secondary' : 'primary';
    const button = (
      <Button
        type="button"
        size="sm"
        variant={variant}
        fullWidth={view === 'list'}
        icon={measuring ? ArrowUp : open ? X : Timer}
        aria-label={t('today:card.actionOf', { action: label, habit: habit.title })}
        onClick={() => {
          if (open) {
            clear();
            return;
          }
          if (!measuring) setPicked(habit.id);
          goToTimer();
        }}
        {...disabledBy(reason)}
      >
        {label}
      </Button>
    );
    return view === 'list' ? (
      <HabitLogRowAction column={variant}>{button}</HabitLogRowAction>
    ) : (
      button
    );
  };

  const measure = nothingToTime ? (
    <EmptyState {...emptyState} />
  ) : (
    <Stack gap={6}>
      <StopwatchSummary items={items} minutes={totalMinutes(times)} known={data !== undefined} />
      {run || timed ? <Stack id={timerId}>{panel}</Stack> : null}
      <TodayHabits
        id="timed"
        title={t('list.title')}
        habits={items}
        branches={branches}
        day={localToday}
        closed={false}
        habit={(item, view, headingLevel) => (
          <TodayHabitCard
            key={item.habit.id}
            item={item}
            meta={metaOf(item)}
            week={cells.get(item.habit.id)}
            day={localToday}
            when="today"
            headingLevel={headingLevel}
            view={view}
            action={actionOf(item, view)}
            notSynced={pending.has(item.habit.id)}
            onServing={(next) => void logServing(next)}
            onOpenSheet={setSheetFor}
          />
        )}
      />
      <TodayTimes
        times={times}
        branches={branches}
        timeZone={timeZone}
        onOpen={(habit) => setSheetFor(items.find((item) => item.habit.id === habit.id) ?? null)}
      />
    </Stack>
  );
  const history = (
    <Stack gap={6}>
      {/* The shell hides its small timer on this page, so an open run shows in both tabs. */}
      {run ? <Stack>{panel}</Stack> : null}
      <TimeHistory
        times={past}
        branches={branches}
        timeZone={timeZone}
        saveLog={saveLog}
        removeLog={removeLog}
      />
    </Stack>
  );

  return (
    <MainPage
      title={t('page.title')}
      description={t('page.description')}
      actions={
        nothingToTime ? null : (
          <Button type="button" icon={Plus} onClick={() => setRegistering(true)}>
            {t('register.title')}
          </Button>
        )
      }
    >
      <Tabs
        aria-label={t('tabs')}
        invalidLabel={t('tabsInvalid')}
        value={tab}
        onValueChange={goTo}
        items={TABS.map((item) => ({
          value: item,
          label: t(`views.${item}`),
          panel: item === tab ? (tab === 'past' ? history : measure) : null,
        }))}
      />
      {overlays}
      {registering ? (
        <RegisterTimeDialog
          habits={habits}
          branches={branches}
          blockOf={blockOf}
          running={running}
          onStart={start}
          onLog={async (habit, { minutes, value, moment, note }) => {
            const item = items.find((entry) => entry.habit.id === habit.id);
            if (!item) return;
            const main = habit.unit === 'minutes';
            await saveLog(item, {
              value: main ? minutes : (value ?? 0),
              extraValue: main ? null : minutes,
              moment,
              note: note.trim(),
              localDate: localToday,
            });
            toast(t('saved', { count: minutes, habit: habit.title }));
          }}
          onClose={() => setRegistering(false)}
        />
      ) : null}
      <TodayLogSheet
        item={sheetFor && (items.find(({ habit }) => habit.id === sheetFor.habit.id) ?? sheetFor)}
        day={localToday}
        today={localToday}
        timeZone={timeZone}
        onClose={() => setSheetFor(null)}
        onSave={(item, entry, edited) => {
          setSheetFor(null);
          void saveLog(item, entry, edited);
        }}
        onDelete={(item, log) => {
          removeLog(item, log).then(
            () => toast(t('today:sheet.logs.deleted')),
            () => toast(t('today:sheet.logs.deleteFailed'), { tone: 'info' }),
          );
        }}
      />
      <TodayTimer />
    </MainPage>
  );
}
