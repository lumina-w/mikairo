import {
  Button,
  ChipGroup,
  ConfirmDialog,
  EmptyState,
  FormField,
  HabitPickerList,
  NumberWithUnit,
  PageTemplate,
  Skeleton,
  SkeletonRegion,
  Stack,
  StopwatchPanel,
  type StopwatchProgress,
  StopwatchStopSheet,
  toast,
} from '@mikairo/ui';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { useNavigate, useSearchParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMe } from '@/features/account/use-me';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { branchesOf, nameIn } from '@/features/habits/habit-list/habit-groups';
import { showLocalNotification } from '@/features/notifications/local-notifications';
import { useNow } from '@/features/sessions/use-now';
import { durationWords } from '@/features/stopwatch/duration-words';
import { elapsedSeconds, measuredMinutes } from '@/features/stopwatch/stopwatch-time';
import {
  STOPWATCH_NOTIFICATION,
  useLoggedOn,
  useOpenRun,
  useStopwatchActions,
  useTimedHabits,
} from '@/features/stopwatch/use-stopwatch';
import { useToday } from '@/features/today/use-today';
import type { components } from '@/shared/api/schema.gen';
import { formatLocalDate, todayIn } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';
import { areaColor } from '@/shared/lib/life-areas';

type Habit = components['schemas']['Habit'];
type Moment = components['schemas']['Moment'];

/**
 * The stopwatch (flow 09): pick a free habit counted in minutes, start, pause and resume, then
 * confirm the minutes as a log on the run's start day. The run lives in Dexie and the outbox,
 * so it keeps its time with the app closed or offline.
 */
export function StopwatchPage() {
  const { t, i18n } = useTranslation('stopwatch');
  const locale = i18n.language;
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const me = useMe();
  const tree = useLifeTree();
  const today = useToday();
  const run = useOpenRun();
  const habits = useTimedHabits();
  const actions = useStopwatchActions();
  const [picked, setPicked] = useState<string | undefined>(params.get('habit') ?? undefined);
  const [discarding, setDiscarding] = useState(false);
  const [stopping, setStopping] = useState(false);
  const now = useNow(run?.status === 'running');

  const runHabit = useLiveQuery(
    async () => (run ? await db.habits.get(run.habit) : undefined),
    [run?.habit],
  );
  const timeZone = me.data?.timezone;
  const localToday = timeZone ? todayIn(timeZone) : undefined;
  const habit = run ? runHabit : habits?.find((item) => item.id === picked);
  const logged = useLoggedOn(run ? undefined : habit, localToday);

  if (run === undefined || habits === undefined) {
    return (
      <PageTemplate title={t('page.title')}>
        <SkeletonRegion label={t('page.loading')}>
          <Skeleton />
          <Skeleton />
        </SkeletonRegion>
      </PageTemplate>
    );
  }

  if (!run && habits.length === 0) {
    return (
      <PageTemplate title={t('page.title')} description={t('page.description')}>
        <EmptyState
          illustration="empty-sessions"
          title={t('empty.title')}
          action={
            <Button
              type="button"
              variant="primary"
              icon={Plus}
              onClick={() => void navigate('/habits/new')}
            >
              {t('empty.action')}
            </Button>
          }
        >
          {t('empty.body')}
        </EmptyState>
      </PageTemplate>
    );
  }

  const branches = branchesOf(tree.data ?? []);
  const elapsed = run ? elapsedSeconds(run, now) : 0;
  const progress = habit ? progressOf(habit, today.data, run?.local_date ?? localToday, t) : null;
  const startBlock = !habit
    ? { startDisabled: true as const, startDisabledReason: t('panel.pickFirst') }
    : localToday && habit.start_date > localToday
      ? {
          startDisabled: true as const,
          startDisabledReason: t('panel.notStarted', {
            date: formatLocalDate(habit.start_date, locale, { day: 'numeric', month: 'long' }),
          }),
        }
      : logged
        ? { startDisabled: true as const, startDisabledReason: t('panel.loggedToday') }
        : {};

  const start = async () => {
    if (!habit || !localToday) return;
    const started = await actions.start(habit, localToday);
    void showLocalNotification(
      habit.title,
      t('notification.body', {
        time: new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(
          new Date(started.started_at),
        ),
      }),
      STOPWATCH_NOTIFICATION,
    );
  };

  return (
    <PageTemplate title={t('page.title')} description={t('page.description')}>
      <Stack gap={6}>
        {run ? null : (
          <HabitPickerList
            mode="single"
            legend={t('picker.legend')}
            emptyLabel={t('picker.empty')}
            locale={locale}
            value={picked ?? ''}
            onValueChange={setPicked}
            habits={habits.map((item) => {
              const branch = branches.get(item.subcategory);
              return {
                id: item.id,
                name: item.title,
                color: (branch && areaColor[branch.area.key]) ?? 'slate',
                ...(branch ? { meta: nameIn(branch.subcategory, locale) } : {}),
              };
            })}
          />
        )}
        <StopwatchPanel
          {...startBlock}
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
          onStart={() => void start()}
          onPause={() => run && void actions.pause(run)}
          onResume={() => run && void actions.resume(run)}
          onStop={() => setStopping(true)}
          onDiscard={() => setDiscarding(true)}
        />
      </Stack>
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
          if (run) void actions.discard(run).then(() => toast(t('discarded')));
        }}
      >
        {t('discardDialog.body')}
      </ConfirmDialog>
      {run && runHabit && stopping ? (
        <StopSheet
          habit={runHabit}
          elapsed={elapsed}
          onClose={() => setStopping(false)}
          onSave={async (input) => {
            setStopping(false);
            await actions.stop(run, runHabit, input);
            toast(t('saved', { count: input.minutes, habit: runHabit.title }));
          }}
        />
      ) : null}
    </PageTemplate>
  );
}

/** The habit's progress on the run's day, from Today while it is that day; none in money. */
function progressOf(
  habit: Habit,
  today: ReturnType<typeof useToday>['data'],
  date: string | undefined,
  t: TFunction<'stopwatch'>,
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

interface StopSheetProps {
  habit: Habit;
  elapsed: number;
  onClose: () => void;
  onSave: (input: {
    minutes: number;
    value: number | null;
    moment: Moment | null;
    note: string;
  }) => Promise<void>;
}

/** Step 4 of flow 09: the measured minutes to confirm, the main value, the moment and a note. */
/** Mounted on each opening, so it proposes what the run measured until then. */
function StopSheet({ habit, elapsed, onClose, onSave }: StopSheetProps) {
  const { t, i18n } = useTranslation('stopwatch');
  const locale = i18n.language;
  const measured = measuredMinutes(elapsed);
  const [minutes, setMinutes] = useState(measured);
  const [value, setValue] = useState<number | null>(null);
  const [moment, setMoment] = useState<Moment | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const extraMinutes = habit.unit !== 'minutes';

  const save = async () => {
    if (extraMinutes && value === null) return;
    setSaving(true);
    try {
      await onSave({ minutes, value: extraMinutes ? value : null, moment, note });
    } finally {
      setSaving(false);
    }
  };

  return (
    <StopwatchStopSheet
      open
      title={t('stopSheet.title')}
      closeLabel={t('stopSheet.close')}
      cancelLabel={t('stopSheet.back')}
      saveLabel={t('stopSheet.save')}
      measured={t('stopSheet.measured', { count: measured, habit: habit.title })}
      minutes={minutes}
      minutesLabel={t('stopSheet.minutes')}
      minutesLabels={{
        decrease: t('stopSheet.decrease'),
        increase: t('stopSheet.increase'),
        minimumReached: t('stopSheet.minimumReached'),
        maximumReached: t('stopSheet.maximumReached'),
      }}
      minutesValueText={(formatted, count) =>
        t('stopSheet.minutesText', { value: formatted, count })
      }
      locale={locale}
      onMinutesChange={setMinutes}
      onClose={onClose}
      onSave={() => void save()}
      {...(saving
        ? { saving: true as const, savingReason: t('stopSheet.saving') }
        : { saving: false as const })}
    >
      {extraMinutes ? (
        <NumberWithUnit
          label={t('stopSheet.value')}
          helper={t('stopSheet.valueHelper')}
          placeholder={t('stopSheet.valuePlaceholder')}
          unit={t(`onboarding:firstHabit.units.${habit.unit}.short`)}
          locale={locale}
          decimals={0}
          min={0}
          required
          value={value}
          onValueChange={setValue}
          errorMessages={{
            valueMissing: t('stopSheet.valueMissing'),
            badInput: t('stopSheet.valueMissing'),
            rangeUnderflow: t('stopSheet.valueMissing'),
            rangeOverflow: t('stopSheet.valueMissing'),
          }}
        />
      ) : null}
      {habit.repeatable && habit.moments?.length ? (
        <ChipGroup
          label={t('stopSheet.moment')}
          value={moment}
          onValueChange={(next) => setMoment(next as Moment | null)}
          options={habit.moments.map((item) => ({
            value: item,
            label: t(`today:card.segments.${item}`),
          }))}
        />
      ) : null}
      <FormField
        type="multiline"
        label={t('stopSheet.note')}
        helper={t('stopSheet.noteHelper')}
        placeholder={t('stopSheet.notePlaceholder')}
        maxLength={280}
        counterLabel={(length, max) => t('stopSheet.noteCounter', { length, max })}
        errorMessages={{ valueMissing: t('stopSheet.required') }}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
    </StopwatchStopSheet>
  );
}
