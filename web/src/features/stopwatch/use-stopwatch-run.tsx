import { ConfirmDialog, StopwatchPanel, type StopwatchProgress, toast } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import type { TFunction } from 'i18next';
import { Trash2 } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { branchesOf } from '@/features/habits/habit-list/habit-groups';
import { showLocalNotification } from '@/features/notifications/local-notifications';
import { useNow } from '@/features/sessions/use-now';
import { durationWords } from '@/features/stopwatch/duration-words';
import { categoryOf } from '@/features/stopwatch/habit-category';
import { startBlock } from '@/features/stopwatch/start-block';
import { StopSheet } from '@/features/stopwatch/stop-sheet';
import { elapsedSeconds, type StopwatchRun } from '@/features/stopwatch/stopwatch-time';
import {
  STOPWATCH_NOTIFICATION,
  useLoggedOn,
  useOpenRun,
  useStopwatchActions,
} from '@/features/stopwatch/use-stopwatch';
import { useToday } from '@/features/today/use-today';
import type { components } from '@/shared/api/schema.gen';
import { todayIn } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

type Habit = components['schemas']['Habit'];

export interface StopwatchRunView {
  /** The open run; null without one, undefined while it loads. */
  run: StopwatchRun | null | undefined;
  /** The habit on the panel: the one of the open run, or the picked one. */
  habit: Habit | undefined;
  /** Starts a run at once on a habit that can take it. */
  start: (habit: Habit) => Promise<void>;
  /** The time and its buttons. */
  panel: ReactNode;
  /** The question before a discard and the sheet that logs, to place outside any dialog. */
  overlays: ReactNode;
  /** The sheet is open; a dialog steps aside meanwhile, since sheets go under dialogs. */
  covered: boolean;
}

/**
 * The open run, or the picked habit ready to start (flow 09), with every action wired: its own
 * page and the dialog of Today draw the same parts. There is one run at a time, so an open one
 * wins over the picked habit.
 */
export function useStopwatchRun({
  picked,
  onSaved,
  onDiscarded,
}: {
  picked: Habit | undefined;
  /** Runs once the time is logged. */
  onSaved?: ((habitId: string) => void) | undefined;
  /** Runs once the run is thrown away. */
  onDiscarded?: (() => void) | undefined;
}): StopwatchRunView {
  const { t, i18n } = useTranslation(['stopwatch', 'today', 'onboarding']);
  const locale = i18n.language;
  const me = useMe();
  const today = useToday();
  const run = useOpenRun();
  const tree = useLifeTree();
  const actions = useStopwatchActions();
  const [discarding, setDiscarding] = useState(false);
  const [stopping, setStopping] = useState(false);
  const now = useNow(run?.status === 'running');
  const stored = useLiveQuery(
    async () => (run ? await db.habits.get(run.habit) : undefined),
    [run?.habit],
  );
  const timeZone = me.data?.timezone;
  const localToday = timeZone ? todayIn(timeZone) : undefined;
  const habit = run ? (stored ?? (picked?.id === run.habit ? picked : undefined)) : picked;
  const logged = useLoggedOn(run ? undefined : habit, localToday);

  const elapsed = run ? elapsedSeconds(run, now) : 0;
  const progress = habit ? progressOf(habit, today.data, run?.local_date ?? localToday, t) : null;
  // A run of another day adds to that day, not to today.
  const loggedToday =
    habit && run?.local_date === localToday && loggedValue(habit, today.data) > 0
      ? progress?.valueText
      : undefined;
  const reason = habit
    ? startBlock(habit, { today: localToday, logged }, t, locale)
    : t('panel.pickFirst');
  const blocked = reason ? { startDisabled: true as const, startDisabledReason: reason } : {};
  const category = habit && categoryOf(branchesOf(tree.data ?? []).get(habit.subcategory), locale);

  const start = async (target: Habit) => {
    if (!localToday) return;
    const started = await actions.start(target, localToday);
    void showLocalNotification(
      target.title,
      t('notification.body', {
        time: new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(
          new Date(started.started_at),
        ),
      }),
      STOPWATCH_NOTIFICATION,
    );
  };

  return {
    run,
    habit,
    start,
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
        onStop={() => setStopping(true)}
        onDiscard={() => setDiscarding(true)}
      />
    ),
    covered: Boolean(run && habit && stopping),
    overlays: (
      <>
        <ConfirmDialog
          open={discarding}
          icon={Trash2}
          tone="destructive"
          title={t('discardDialog.title')}
          confirmIcon={Trash2}
          confirmLabel={t('discardDialog.confirm')}
          cancelLabel={t('discardDialog.cancel')}
          closeLabel={t('discardDialog.close')}
          onCancel={() => setDiscarding(false)}
          onConfirm={() => {
            setDiscarding(false);
            if (!run) return;
            void actions.discard(run).then(() => {
              toast(t('discarded'));
              onDiscarded?.();
            });
          }}
        >
          {t('discardDialog.body')}
        </ConfirmDialog>
        {run && habit && stopping ? (
          <StopSheet
            habit={habit}
            elapsed={elapsed}
            logged={loggedToday}
            onClose={() => setStopping(false)}
            onSave={async (input) => {
              setStopping(false);
              await actions.stop(run, habit, input);
              toast(t('saved', { count: input.minutes, habit: habit.title }));
              onSaved?.(habit.id);
            }}
          />
        ) : null}
      </>
    ),
  };
}

/** What the habit has on the day Today shows, in its unit. */
function loggedValue(habit: Habit, today: ReturnType<typeof useToday>['data']): number {
  return today?.habits.find((entry) => entry.habit.id === habit.id)?.today.total_value ?? 0;
}

/** The habit's progress on the run's day, from Today while it is that day; none in money. */
function progressOf(
  habit: Habit,
  today: ReturnType<typeof useToday>['data'],
  date: string | undefined,
  t: TFunction<['stopwatch', 'today', 'onboarding']>,
): StopwatchProgress | null {
  if (!today || today.date !== date || habit.unit === 'money') return null;
  const item = today.habits.find((entry) => entry.habit.id === habit.id);
  if (!item) return null;
  const max = Math.max(item.period.target, item.period.minimum, 1);
  const value = item.today.total_value;
  return {
    label: t('progress.label', { habit: habit.title }),
    max,
    value: Math.min(value, max),
    valueText: t('progress.text', {
      value,
      max,
      unit: t(`onboarding:firstHabit.units.${habit.unit}.short`),
    }),
  };
}
