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
  ListChecks,
  Pencil,
  Plus,
  Repeat,
  SquareCheck,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { CheckpointDialog } from '@/features/vision/checkpoint-dialogs';
import { useCheckpointPlan } from '@/features/vision/checkpoint-plan';
import { PlanItemLink } from '@/features/vision/objective-link';
import { isOpen } from '@/features/vision/objective-status';
import { reviewAddress } from '@/features/vision/review-address';
import { ReviewLink } from '@/features/vision/review-link';
import {
  type Checkpoint,
  type Objective,
  useDeleteCheckpoint,
  useUpdateCheckpoint,
} from '@/features/vision/use-vision';
import { useVisionError } from '@/features/vision/vision-error';
import { useVisionText } from '@/features/vision/vision-format';
import { openPeriodsOf, quarterNumber } from '@/features/vision/vision-periods';
import { usePlanItem } from '@/features/vision/use-plan-item';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/**
 * The checkpoints of an objective (flow 21, steps 5 to 9): what each period expects, when it opens
 * or how it ended, its goal and habits, and one menu with everything that can be done with it. The
 * halves of the year sit side by side. An ended year is only read.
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
  const { amount, checkpointName, periodName } = useVisionText();
  const explain = useVisionError();
  const update = useUpdateCheckpoint();
  const remove = useDeleteCheckpoint();
  const [editing, setEditing] = useState<{ checkpoint: Checkpoint | undefined }>();
  const { planOf, dialog: planDialog } = useCheckpointPlan(objective, today, online);
  const { openItem, summary } = usePlanItem();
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
  const active = isOpen(objective.status) && `${objective.year}-12-31` >= today;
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

  /** Everything that can be done with a checkpoint, in one menu. */
  const menuOf = (checkpoint: Checkpoint) => {
    const running = checkpoint.state === 'locked' || checkpoint.state === 'open';
    if (!active || !running || checkpoint.period_end < today) return undefined;
    const named = t('checkpoint.moreNamed', { period: checkpointName(checkpoint) });
    const mark: MenuItem = {
      value: 'mark',
      label: checkpoint.done ? t('checkpoint.undo') : t('checkpoint.markDone'),
      icon: SquareCheck,
      ...offline,
      onSelect: () =>
        update.mutate(
          { id: checkpoint.id, body: { done: !checkpoint.done } },
          { onError: (error) => toast(explain(error)) },
        ),
    };
    const items: MenuItem[] = [
      ...(objective.type === 'achievement' && checkpoint.state === 'open' ? [mark] : []),
      ...planOf(checkpoint),
      {
        value: 'edit',
        label: t('checkpoint.edit'),
        icon: Pencil,
        ...offline,
        onSelect: () => setEditing({ checkpoint }),
      },
      {
        value: 'delete',
        label: t('checkpoint.delete'),
        icon: Trash2,
        tone: 'danger',
        ...offline,
        onSelect: () => setDeleting(checkpoint),
      },
    ];
    return (
      <Menu
        label={named}
        items={items}
        trigger={<IconButton type="button" variant="ghost" icon={Ellipsis} aria-label={named} />}
      />
    );
  };

  const itemOf = (checkpoint: Checkpoint): CheckpointTimelineItem => {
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
                <PlanItemLink item={{ kind: 'goal', id: goal }} onOpen={openItem} />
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
                <ReviewLink to={reviewAddress(objective.year, quarter)} />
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
                <PlanItemLink item={{ kind: 'habit', id: habit }} onOpen={openItem} />
              </ListRow>
            ))}
          </Stack>
        ) : undefined,
      menu: menuOf(checkpoint),
    };
  };
  // Each half of the year in its own column, by the month its period starts.
  const halves = ([1, 2] as const)
    .map((number) => ({
      number,
      items: objective.checkpoints
        .filter((row) => (Number(row.period_start.slice(5, 7)) <= 6 ? 1 : 2) === number)
        .map(itemOf),
    }))
    .filter((half) => half.items.length > 0);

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
      {halves.length === 0 ? (
        <Text tone="muted">{t('checkpoint.empty')}</Text>
      ) : (
        <Stack gap={6} columns={halves.length === 2 ? 2 : 1}>
          {halves.map((half) => (
            <CheckpointTimeline
              key={half.number}
              label={`${t('checkpoint.title')}: ${periodName({ span: 'half_year', number: half.number })}`}
              items={half.items}
            />
          ))}
        </Stack>
      )}
      {summary}
      {editing ? (
        <CheckpointDialog
          objective={objective}
          checkpoint={editing.checkpoint}
          free={free}
          onClose={() => setEditing(undefined)}
        />
      ) : null}
      {planDialog}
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
