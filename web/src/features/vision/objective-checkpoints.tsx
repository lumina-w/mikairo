import {
  Button,
  CheckpointTimeline,
  type CheckpointTimelineItem,
  ConfirmDialog,
  IconButton,
  ListRow,
  Stack,
  Text,
  toast,
} from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CalendarRange,
  Flag,
  Link2,
  ListChecks,
  Pencil,
  Plus,
  Repeat,
  SquareCheck,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { CheckpointDialog, LinkHabitsDialog } from '@/features/vision/checkpoint-dialogs';
import {
  type Checkpoint,
  type Objective,
  useDeleteCheckpoint,
  useUpdateCheckpoint,
} from '@/features/vision/use-vision';
import { useVisionError } from '@/features/vision/vision-error';
import { useVisionText } from '@/features/vision/vision-format';
import { openPeriodsOf } from '@/features/vision/vision-periods';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/**
 * The checkpoints of an objective (flow 21, steps 5 to 9): what each period expects, when it opens
 * or how it ended, its goal and habits and, while a quarter is open, the ways to plan it.
 */
export function ObjectiveCheckpoints({
  objective,
  today,
  online,
}: {
  objective: Objective;
  today: LocalDate;
  online: boolean;
}) {
  const { t, i18n } = useTranslation('vision');
  const navigate = useNavigate();
  const openForm = useOpenForm();
  const { amount, checkpointName } = useVisionText();
  const explain = useVisionError();
  const update = useUpdateCheckpoint();
  const remove = useDeleteCheckpoint();
  const [editing, setEditing] = useState<{ checkpoint: Checkpoint | undefined }>();
  const [linking, setLinking] = useState<Checkpoint>();
  const [deleting, setDeleting] = useState<Checkpoint>();
  const titles =
    useLiveQuery(async () => {
      const [habits, goals] = await Promise.all([db.habits.toArray(), db.goals.toArray()]);
      return new Map([...habits, ...goals].map((row) => [row.id, row.title]));
    }, []) ?? new Map<string, string>();

  const active = objective.status === 'active';
  const offline = blockedBy(online ? undefined : t('offlineReason'));
  const day = (date: LocalDate) =>
    formatLocalDate(date, i18n.language, { day: 'numeric', month: 'long' });
  const free = openPeriodsOf(objective.year, objective.deadline, today).filter(
    (period) =>
      !objective.checkpoints.some(
        (checkpoint) => checkpoint.span === period.span && checkpoint.period_start === period.start,
      ),
  );

  const noteOf = (checkpoint: Checkpoint) => {
    if (checkpoint.state === 'locked')
      return t('checkpoint.opensOn', { date: day(checkpoint.opens_on) });
    if (checkpoint.closed_at && checkpoint.final_value !== null)
      return t('checkpoint.endedWith', { value: amount(objective, checkpoint.final_value) });
    if (checkpoint.state === 'open')
      return checkpoint.done
        ? t('checkpoint.done')
        : t('checkpoint.until', { date: day(checkpoint.period_end) });
    return undefined;
  };

  const planOf = (checkpoint: Checkpoint) => {
    const query = `objective=${objective.id}&checkpoint=${checkpoint.id}`;
    return (
      <>
        <Button
          type="button"
          size="sm"
          icon={Repeat}
          {...offline}
          onClick={() => void navigate(`/habits/new?${query}`)}
        >
          {t('checkpoint.createHabit')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          icon={Link2}
          {...offline}
          onClick={() => setLinking(checkpoint)}
        >
          {t('checkpoint.link')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          icon={Flag}
          {...offline}
          onClick={() => openForm(`/goals/new?horizon=quarterly&${query}`)}
        >
          {t('checkpoint.makeGoal')}
        </Button>
      </>
    );
  };

  const actionsOf = (checkpoint: Checkpoint) => {
    const running = checkpoint.state === 'locked' || checkpoint.state === 'open';
    if (!active || !running || checkpoint.period_end < today) return undefined;
    const name = checkpointName(checkpoint);
    return (
      <Stack direction="horizontal" gap={2} wrap>
        {checkpoint.span === 'quarter' && checkpoint.state === 'open' && !checkpoint.goal
          ? planOf(checkpoint)
          : null}
        {objective.type === 'achievement' && checkpoint.state === 'open' ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            icon={SquareCheck}
            {...offline}
            onClick={() =>
              update.mutate(
                { id: checkpoint.id, body: { done: !checkpoint.done } },
                { onError: (error) => toast(explain(error)) },
              )
            }
          >
            {checkpoint.done ? t('checkpoint.undo') : t('checkpoint.markDone')}
          </Button>
        ) : null}
        <IconButton
          type="button"
          variant="ghost"
          icon={Pencil}
          aria-label={t('checkpoint.editNamed', { period: name })}
          {...offline}
          onClick={() => setEditing({ checkpoint })}
        />
        <IconButton
          type="button"
          variant="ghost"
          icon={Trash2}
          aria-label={t('checkpoint.deleteNamed', { period: name })}
          {...offline}
          onClick={() => setDeleting(checkpoint)}
        />
      </Stack>
    );
  };

  const items = objective.checkpoints.map((checkpoint): CheckpointTimelineItem => {
    const note = noteOf(checkpoint);
    const { goal, habits, tasks_count: total } = checkpoint;
    // Once it is the goal of the quarter its tasks are in the plan of that goal.
    const listed = !goal && (total > 0 || (active && checkpoint.period_end >= today));
    const repeated =
      !goal &&
      checkpoint.span === 'quarter' &&
      (checkpoint.routine_lists > 0 ||
        (active && checkpoint.state === 'open' && checkpoint.period_end >= today));
    return {
      id: checkpoint.id,
      period: checkpointName(checkpoint),
      expected:
        checkpoint.expected_value === null
          ? (checkpoint.expected_text ?? '')
          : amount(objective, checkpoint.expected_value),
      state: checkpoint.state,
      stateLabel: t(`checkpoint.state.${checkpoint.state}`),
      nested:
        checkpoint.span === 'quarter' &&
        objective.checkpoints.some(
          (half) =>
            half.span === 'half_year' &&
            half.period_start <= checkpoint.period_start &&
            half.period_end >= checkpoint.period_end,
        ),
      ...(note ? { note } : {}),
      children:
        goal || listed || repeated || habits.length > 0 ? (
          <Stack as="ul" gap={1} aria-label={t('checkpoint.plan')}>
            {goal ? (
              <ListRow
                as="li"
                divider
                icon={Flag}
                title={titles.get(goal) ?? t('checkpoint.goal')}
                description={t('checkpoint.goal')}
                control="chevron"
                asChild
              >
                <Link to={`/goals/${goal}`} />
              </ListRow>
            ) : null}
            {listed ? (
              <ListRow
                as="li"
                divider
                icon={ListChecks}
                title={t('checkpoint.tasks')}
                description={
                  total > 0
                    ? t('checkpoint.tasksDone', { done: checkpoint.tasks_done, total })
                    : t('checkpoint.tasksNone')
                }
                control="chevron"
                asChild
              >
                <Link
                  to={`/goals/vision/objectives/${objective.id}/checkpoints/${checkpoint.id}`}
                />
              </ListRow>
            ) : null}
            {repeated ? (
              <ListRow
                as="li"
                divider
                icon={CalendarRange}
                title={t('checkpoint.routine')}
                description={
                  checkpoint.routine_lists > 0
                    ? t('checkpoint.routineLists', { count: checkpoint.routine_lists })
                    : t('checkpoint.routineNone')
                }
                control="chevron"
                asChild
              >
                <Link
                  to={`/goals/vision/objectives/${objective.id}/checkpoints/${checkpoint.id}/routine`}
                />
              </ListRow>
            ) : null}
            {habits.map((habit) => (
              <ListRow
                key={habit}
                as="li"
                divider
                icon={Repeat}
                title={titles.get(habit) ?? t('checkpoint.habit')}
                control="chevron"
                asChild
              >
                <Link to={`/habits/${habit}`} />
              </ListRow>
            ))}
          </Stack>
        ) : undefined,
      actions: actionsOf(checkpoint),
    };
  });

  return (
    <Stack as="section" gap={4} aria-labelledby="objective-checkpoints">
      <Stack direction="horizontal" justify="between" align="center" gap={3} wrap>
        <Text as="h2" id="objective-checkpoints" variant="heading3">
          {t('checkpoint.title')}
        </Text>
        {active && free.length > 0 ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            icon={Plus}
            {...offline}
            onClick={() => setEditing({ checkpoint: undefined })}
          >
            {t('checkpoint.add')}
          </Button>
        ) : null}
      </Stack>
      {items.length === 0 ? (
        <Text tone="muted">{t('checkpoint.empty')}</Text>
      ) : (
        <CheckpointTimeline label={t('checkpoint.title')} items={items} />
      )}
      {editing ? (
        <CheckpointDialog
          objective={objective}
          checkpoint={editing.checkpoint}
          free={free}
          onClose={() => setEditing(undefined)}
        />
      ) : null}
      {linking ? (
        <LinkHabitsDialog checkpoint={linking} onClose={() => setLinking(undefined)} />
      ) : null}
      <ConfirmDialog
        open={deleting !== undefined}
        tone="destructive"
        icon={Trash2}
        title={t('checkpoint.deleteTitle')}
        closeLabel={t('dismiss')}
        cancelLabel={t('cancel')}
        confirmLabel={t('delete')}
        confirmIcon={Trash2}
        loading={remove.isPending}
        loadingReason={t('deleting')}
        onCancel={() => setDeleting(undefined)}
        onConfirm={() => {
          if (!deleting) return;
          remove.mutate(deleting.id, {
            onSuccess: () => toast(t('checkpoint.deleted')),
            onError: (error) => toast(explain(error)),
            onSettled: () => setDeleting(undefined),
          });
        }}
      >
        {t('checkpoint.deleteBody')}
      </ConfirmDialog>
    </Stack>
  );
}
