import { StopwatchPanel, type StopwatchProgress, toast } from '@mikairo/ui';
import type { TFunction } from 'i18next';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { branchesOf } from '@/features/habits/habit-list/habit-groups';
import { useNow } from '@/features/sessions/use-now';
import { durationWords } from '@/features/stopwatch/duration-words';
import { categoryOf } from '@/features/stopwatch/habit-category';
import { useOpenRun } from '@/features/stopwatch/open-run';
import { startBlock } from '@/features/stopwatch/start-block';
import { StopSheet } from '@/features/stopwatch/stop-sheet';
import { elapsedSeconds, type StopwatchRun } from '@/features/stopwatch/stopwatch-time';
import { useStartRun } from '@/features/stopwatch/use-start-run';
import { useHabitOf, useLoggedOn, useStopwatchActions } from '@/features/stopwatch/use-stopwatch';
import { progressOf } from '@/features/today/today-habit-progress';
import { type TodayHabit, useToday } from '@/features/today/use-today';
import type { components } from '@/shared/api/schema.gen';
import { todayIn } from '@/shared/lib/dates';

type Habit = components['schemas']['Habit'];

export interface StopwatchRunView {
  /** The open run; null without one, undefined while it loads. */
  run: StopwatchRun | null | undefined;
  /** The habit on the panel: the one of the open run, or the picked one. */
  habit: Habit | undefined;
  /** The time and its buttons. */
  panel: ReactNode;
  /** The sheet that logs, to place outside any dialog. */
  sheet: ReactNode;
  /** The sheet is open; the window steps aside meanwhile, since sheets go under dialogs. */
  covered: boolean;
}

/**
 * The open run, or the picked habit ready to start (flow 09), with every action wired for its
 * window. There is one run at a time, so an open one wins over the picked habit.
 */
export function useStopwatchRun({
  picked,
  onSaved,
  onLeave,
}: {
  picked: Habit | undefined;
  /** Runs once the time is logged. */
  onSaved: (habitId: string) => void;
  /** Asks before the run is left without saving. */
  onLeave: (run: StopwatchRun) => void;
}): StopwatchRunView {
  const { t, i18n } = useTranslation(['stopwatch', 'today', 'onboarding']);
  const locale = i18n.language;
  const me = useMe();
  const today = useToday();
  const run = useOpenRun();
  const tree = useLifeTree();
  const actions = useStopwatchActions();
  const start = useStartRun();
  /** The run on the sheet, so the sheet never opens by itself on a later one. */
  const [stopping, setStopping] = useState<string | null>(null);
  const now = useNow(run?.status === 'running');
  const stored = useHabitOf(run);
  const timeZone = me.data?.timezone;
  const localToday = timeZone ? todayIn(timeZone) : undefined;
  const habit = run ? (stored ?? (picked?.id === run.habit ? picked : undefined)) : picked;
  const logged = useLoggedOn(run ? undefined : habit, localToday);

  const elapsed = run ? elapsedSeconds(run, now) : 0;
  // A run of another day adds to that day, not to the one Today shows.
  const item =
    habit && today.data && today.data.date === (run?.local_date ?? localToday)
      ? today.data.habits.find((entry) => entry.habit.id === habit.id)
      : undefined;
  const progress = item && panelProgress(item, t, locale);
  const reason = habit
    ? startBlock(habit, { today: localToday, logged }, t, locale)
    : t('panel.pickFirst');
  const blocked = reason ? { startDisabled: true as const, startDisabledReason: reason } : {};
  const category = habit && categoryOf(branchesOf(tree.data ?? []).get(habit.subcategory), locale);
  const covered = Boolean(run && habit && stopping === run.id);

  return {
    run,
    habit,
    covered,
    panel: (
      <StopwatchPanel
        {...blocked}
        {...(category ? { category } : {})}
        habit={habit?.title ?? ''}
        status={run ? (run.status === 'paused' ? 'paused' : 'running') : 'idle'}
        elapsed={elapsed}
        elapsedLabel={durationWords(elapsed, t)}
        locale={locale}
        {...(progress ? { progress } : {})}
        startLabel={t('panel.start')}
        pauseLabel={t('panel.pause')}
        resumeLabel={t('panel.resume')}
        stopLabel={t('panel.stop')}
        discardLabel={t('panel.discard')}
        pausedLabel={t('panel.paused')}
        onStart={() => habit && void start(habit)}
        onPause={() => run && void actions.pause(run)}
        onResume={() => run && void actions.resume(run)}
        onStop={() => run && setStopping(run.id)}
        onDiscard={() => run && onLeave(run)}
      />
    ),
    sheet:
      run && habit && covered ? (
        <StopSheet
          habit={habit}
          elapsed={elapsed}
          logged={run.local_date === localToday ? loggedText(item, t) : undefined}
          onClose={() => setStopping(null)}
          onSave={async (input) => {
            setStopping(null);
            await actions.stop(run, habit, input);
            toast(t('saved', { count: input.minutes, habit: habit.title }));
            onSaved(habit.id);
          }}
        />
      ) : null,
  };
}

/** The bar of the panel, with the words and the figures of the card of the habit. */
function panelProgress(item: TodayHabit, t: TFunction, locale: string): StopwatchProgress {
  const { value, max, summary } = progressOf(item, t, locale);
  return {
    label: t('stopwatch:progress.label', { habit: item.habit.title }),
    max,
    value: Math.min(value, max),
    valueText: summary,
  };
}

/** What the habit already has today, for the sheet; nothing in money or before the first log. */
function loggedText(item: TodayHabit | undefined, t: TFunction): string | undefined {
  if (!item || item.habit.unit === 'money' || item.today.total_value <= 0) return undefined;
  return t('stopwatch:progress.text', {
    value: item.today.total_value,
    max: Math.max(item.period.target, item.period.minimum, 1),
    unit: t(`onboarding:firstHabit.units.${item.habit.unit}.short`),
  });
}
