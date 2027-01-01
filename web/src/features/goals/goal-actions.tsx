import { Button, ConfirmDialog, IconButton, Menu, type MenuItem, toast } from '@mikairo/ui';
import {
  Archive,
  CalendarClock,
  Check,
  CircleCheck,
  CirclePlus,
  Ellipsis,
  Pencil,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { busy } from '@/features/auth/field-copy';
import { MAX_SUBGOALS } from '@/features/goals/goal-draft';
import { childHorizonOf, creatablePeriods, inClosingWindow } from '@/features/goals/goal-periods';
import { recordings } from '@/features/goals/goal-standing';
import { RecordValue } from '@/features/goals/record-value';
import { RestoreGoalButton } from '@/features/goals/restore-goal-button';
import { type Goal, useArchiveGoal, useCloseGoal, useGoalLocks } from '@/features/goals/use-goals';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { describeError } from '@/shared/api/describe-error';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { type LocalDate, type WeekRule, weekStartDayOn } from '@/shared/lib/dates';

/** Closes a goal once the person confirms it: it cannot be undone. */
function CloseGoal({
  goal,
  online,
  onError,
}: {
  goal: Goal;
  online: boolean;
  onError: (message: string | undefined) => void;
}) {
  const { t } = useTranslation('goals');
  const close = useCloseGoal();
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <Button
        type="button"
        icon={Check}
        {...blockedBy(online ? undefined : t('detail.offlineReason'))}
        onClick={() => setConfirming(true)}
      >
        {t('card.close')}
      </Button>
      <ConfirmDialog
        open={confirming}
        icon={CalendarClock}
        title={t('detail.closeTitle')}
        confirmIcon={CircleCheck}
        confirmLabel={t('detail.closeNow')}
        cancelLabel={t('form.close')}
        closeLabel={t('detail.sheet.close')}
        {...busy(close.isPending, t('detail.closingNow'))}
        onCancel={() => setConfirming(false)}
        onConfirm={() =>
          void close.mutateAsync(goal.id).then(
            () => {
              setConfirming(false);
              onError(undefined);
              toast(t('detail.closed'), { tone: 'success' });
            },
            (reason: unknown) => {
              setConfirming(false);
              onError(describeError(reason));
            },
          )
        }
      >
        {t('detail.closeBody')}
      </ConfirmDialog>
    </>
  );
}

function ArchiveGoal({
  goal,
  online,
  habits,
  onChoose,
  onError,
}: {
  goal: Goal;
  online: boolean;
  habits: string[];
  onChoose: (() => void) | undefined;
  onError: (message: string | undefined) => void;
}) {
  const { t } = useTranslation('goals');
  const archive = useArchiveGoal();
  return (
    <Button
      type="button"
      icon={Archive}
      {...(online
        ? busy(archive.isPending, t('detail.archiving'))
        : blockedBy(t('detail.offlineReason')))}
      onClick={() =>
        onChoose
          ? onChoose()
          : void archive.mutateAsync({ id: goal.id, habits }).then(
              () => {
                onError(undefined);
                toast(t('detail.archived'), { tone: 'success' });
              },
              (reason: unknown) => onError(describeError(reason)),
            )
      }
    >
      {t('detail.archive')}
    </Button>
  );
}

function RescheduleGoal({ goal, online }: { goal: Goal; online: boolean }) {
  const { t } = useTranslation('goals');
  const openForm = useOpenForm();
  const locks = useGoalLocks(online);
  const locked = locks.data?.some((lock) => lock.horizon === goal.horizon) ?? false;
  const reason = !online
    ? t('detail.offlineReason')
    : locked
      ? t('detail.lockedReason', { goals: t(`locked.goals.${goal.horizon}`) })
      : undefined;
  return (
    <Button
      type="button"
      icon={RotateCcw}
      {...blockedBy(reason)}
      onClick={() => openForm(`/goals/new?rescheduled_from=${goal.id}`)}
    >
      {t('detail.reschedule')}
    </Button>
  );
}

/** What an open goal takes: its values, its changes, its parts and steps and, past its deadline, its close. */
function OpenGoalActions({
  goal,
  today,
  weekRule,
  online,
  onError,
}: {
  goal: Goal;
  today: LocalDate;
  weekRule: WeekRule;
  online: boolean;
  onError: (message: string | undefined) => void;
}) {
  const { t } = useTranslation('goals');
  const openForm = useOpenForm();
  const values = recordings(goal, today);
  const [recording, setRecording] = useState<(typeof values)[number]>();
  const due = inClosingWindow(goal, today);
  const editable = goal.period_end >= today;
  const offline = online ? undefined : t('detail.offlineReason');
  const child = childHorizonOf(goal.horizon);
  const start = child
    ? [creatablePeriods(child, today, weekRule)[0], goal.period_start].sort().at(-1)
    : undefined;
  const edit = () => openForm(`/goals/${goal.id}/edit`);

  // A value is saved on the device, so it is the one thing that works offline (flow 20).
  const records: MenuItem[] = values.map((value) => ({
    value: value.metric.id,
    label:
      values.length === 1
        ? t('actions.record')
        : t('actions.recordNamed', { metric: value.metric.title }),
    icon: Pencil,
    onSelect: () => setRecording(value),
  }));
  const [only] = values;
  const main = due ? 'close' : only ? 'record' : 'edit';
  const items: MenuItem[] = [
    ...(main === 'close' ? records : []),
    ...(editable && main !== 'edit'
      ? [
          {
            value: 'edit',
            label: t('actions.edit'),
            icon: Pencil,
            ...blockedBy(offline),
            onSelect: edit,
          },
        ]
      : []),
    ...(editable
      ? [
          {
            value: 'part',
            label: t('actions.addSubgoal'),
            icon: Plus,
            ...blockedBy(
              offline ??
                (goal.subgoals.length >= MAX_SUBGOALS ? t('actions.subgoalLimit') : undefined),
            ),
            onSelect: () => openForm(`/goals/new?subgoal_of_id=${goal.id}`),
          },
        ]
      : []),
    ...(editable && child && start && start <= goal.period_end
      ? [
          {
            value: 'step',
            label: t(`actions.addChild.${goal.horizon}`),
            icon: CirclePlus,
            ...blockedBy(offline),
            onSelect: () =>
              openForm(`/goals/new?horizon=${child}&period_start=${start}&parent_id=${goal.id}`),
          },
        ]
      : []),
  ];

  return (
    <>
      {items.length > 0 ? (
        <Menu
          label={t('detail.more')}
          items={items}
          trigger={
            <IconButton
              type="button"
              variant="secondary"
              icon={Ellipsis}
              aria-label={t('detail.more')}
            />
          }
        />
      ) : null}
      {main === 'close' ? <CloseGoal goal={goal} online={online} onError={onError} /> : null}
      {main === 'record' && values.length === 1 ? (
        <Button type="button" icon={Pencil} onClick={() => setRecording(only)}>
          {t('actions.record')}
        </Button>
      ) : null}
      {main === 'record' && values.length > 1 ? (
        <Menu
          label={t('actions.record')}
          items={records}
          trigger={
            <Button type="button" icon={Pencil}>
              {t('actions.record')}
            </Button>
          }
        />
      ) : null}
      {main === 'edit' && editable ? (
        <Button type="button" icon={Pencil} {...blockedBy(offline)} onClick={edit}>
          {t('actions.edit')}
        </Button>
      ) : null}
      {recording ? (
        <RecordValue
          {...recording}
          today={today}
          weekStartDay={weekStartDayOn(today, weekRule)}
          onClose={() => setRecording(undefined)}
        />
      ) : null}
    </>
  );
}

/**
 * What can be done with a whole goal now, in the title line of its page (flow 14): one main action
 * for each state, with the rest in a menu to its left.
 */
export function GoalActions({
  goal,
  today,
  weekRule,
  online,
  archiveHabits,
  onChooseHabits,
  onError,
}: {
  goal: Goal;
  today: LocalDate;
  weekRule: WeekRule;
  online: boolean;
  /** The habits chosen in the Closing tab to archive with the goal. */
  archiveHabits: string[];
  /** Leads to that choice while it is not on screen, so it is never skipped without being seen. */
  onChooseHabits: (() => void) | undefined;
  /** Shows a failure on the page, since a toast has no error tone; `undefined` clears it. */
  onError: (message: string | undefined) => void;
}) {
  switch (goal.status) {
    case 'active':
      return (
        <OpenGoalActions
          goal={goal}
          today={today}
          weekRule={weekRule}
          online={online}
          onError={onError}
        />
      );
    case 'approved':
      return (
        <ArchiveGoal
          goal={goal}
          online={online}
          habits={archiveHabits}
          onChoose={onChooseHabits}
          onError={onError}
        />
      );
    case 'failed':
      return goal.rescheduled_to ? null : <RescheduleGoal goal={goal} online={online} />;
    case 'archived':
      return <RestoreGoalButton goal={goal} online={online} main onError={onError} />;
    default:
      return null;
  }
}
