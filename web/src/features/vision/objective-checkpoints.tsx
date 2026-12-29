import {
  Button,
  CheckpointTimeline,
  type CheckpointTimelineItem,
  ConfirmDialog,
  IconButton,
  ListRow,
  Menu,
  type MenuItem,
  Stack,
  Text,
  toast,
} from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CalendarRange,
  ClipboardCheck,
  Ellipsis,
  Flag,
  Link2,
  ListChecks,
  type LucideIcon,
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
import { isOpen } from '@/features/vision/objective-status';
import {
  type Checkpoint,
  type Objective,
  useDeleteCheckpoint,
  useUpdateCheckpoint,
} from '@/features/vision/use-vision';
import { useVisionError } from '@/features/vision/vision-error';
import { useVisionText } from '@/features/vision/vision-format';
import { openPeriodsOf, quarterNumber } from '@/features/vision/vision-periods';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/** The look of each way to plan a quarter, in order: no variant repeats, and a ghost has no icon. */
function planLook(index: number, icon: LucideIcon) {
  if (index === 0) return { variant: 'primary', icon } as const;
  return index === 1 ? ({ variant: 'secondary', icon } as const) : ({ variant: 'ghost' } as const);
}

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

  const reviews = useLiveQuery(
    () => db.objective_reviews.where('objective').equals(objective.id).toArray(),
    [objective.id],
  );
  const active = isOpen(objective.status);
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

  const planOf = (checkpoint: Checkpoint): (MenuItem & { icon: LucideIcon })[] => {
    const query = `objective=${objective.id}&checkpoint=${checkpoint.id}`;
    return [
      {
        value: 'habit',
        label: t('checkpoint.createHabit'),
        icon: Repeat,
        ...offline,
        onSelect: () => void navigate(`/habits/new?${query}`),
      },
      {
        value: 'link',
        label: t('checkpoint.link'),
        icon: Link2,
        ...offline,
        onSelect: () => setLinking(checkpoint),
      },
      {
        value: 'goal',
        label: t('checkpoint.makeGoal'),
        icon: Flag,
        ...offline,
        onSelect: () => openForm(`/goals/new?horizon=quarterly&${query}`),
      },
    ];
  };

  const actionsOf = (checkpoint: Checkpoint) => {
    const running = checkpoint.state === 'locked' || checkpoint.state === 'open';
    if (!active || !running || checkpoint.period_end < today) return undefined;
    const name = checkpointName(checkpoint);
    const open = checkpoint.state === 'open';
    const plan =
      checkpoint.span === 'quarter' && open && !checkpoint.goal ? planOf(checkpoint) : [];
    // An achievement leads with its mark, so the ways to plan it wait in a menu.
    const marked = objective.type === 'achievement' && open;
    return (
      <Stack direction="horizontal" gap={2} wrap>
        {marked
          ? null
          : plan.map(({ value, label, icon, onSelect }, index) => (
              <Button
                key={value}
                type="button"
                size="sm"
                {...planLook(index, icon)}
                {...offline}
                onClick={onSelect}
              >
                {label}
              </Button>
            ))}
        {marked ? (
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
        {marked && plan.length > 0 ? (
          <Menu
            label={t('checkpoint.moreNamed', { period: name })}
            items={plan}
            trigger={
              <IconButton
                type="button"
                variant="ghost"
                icon={Ellipsis}
                aria-label={t('checkpoint.moreNamed', { period: name })}
              />
            }
          />
        ) : null}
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
    const closed = checkpoint.state === 'reached' || checkpoint.state === 'missed';
    // The review of the quarter that ends with the checkpoint (flow 25).
    const quarter = quarterNumber(checkpoint.period_end);
    const decision = reviews?.find((row) => quarterNumber(row.period_start) === quarter)?.decision;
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
        goal || listed || repeated || closed || habits.length > 0 ? (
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
                <Link to={`/vision/objectives/${objective.id}/checkpoints/${checkpoint.id}`} />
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
                  to={`/vision/objectives/${objective.id}/checkpoints/${checkpoint.id}/routine`}
                />
              </ListRow>
            ) : null}
            {closed ? (
              <ListRow
                as="li"
                divider
                icon={ClipboardCheck}
                title={t('review.title')}
                description={t(decision ? `review.decided.${decision}` : 'review.open')}
                control="chevron"
                asChild
              >
                <Link to={`/vision/review/${objective.year}/${quarter}`} />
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
