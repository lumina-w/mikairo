import {
  Button,
  Card,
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
import { FillCheckpoints } from '@/features/savings/fill-checkpoints';
import { type SavingsClock, useSavings } from '@/features/savings/use-savings';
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
import { holds, openPeriodsOf, quarterNumber } from '@/features/vision/vision-periods';
import { usePlanItem } from '@/features/vision/use-plan-item';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/**
 * The checkpoints of an objective (flow 21, steps 5 to 9): each half-year with its quarters inside
 * and each quarter with its months, what each one expects, when it opens or how it ended, its goal
 * and habits, and one menu with everything that can be done with it. Only the current quarter
 * starts open. An ended year is only read.
 */
export function ObjectiveCheckpoints({
  objective,
  clock,
  online,
}: {
  objective: Objective;
  clock: SavingsClock;
  online: boolean;
}) {
  const { t, i18n } = useTranslation('vision');
  const { today } = clock;
  const { amount, checkpointName } = useVisionText();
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
  const savings = useSavings(objective.id, clock, online, objective.savings_plans > 0);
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

  /** The shortest period that holds another one: a month goes in its half-year without its quarter. */
  const parentOf = (checkpoint: Checkpoint) =>
    objective.checkpoints
      .filter((other) => other.span !== checkpoint.span && holds(other, checkpoint))
      .sort((one, other) => Number(holds(one, other)) - Number(holds(other, one)))[0];
  const insideOf = (parent: Checkpoint | undefined) =>
    objective.checkpoints
      .filter((row) => parentOf(row)?.id === parent?.id)
      .sort((one, other) => one.period_start.localeCompare(other.period_start));

  const itemOf = (checkpoint: Checkpoint): CheckpointTimelineItem => {
    const note = noteOf(checkpoint);
    const inside = insideOf(checkpoint);
    const { goal, habits, tasks_count: total } = checkpoint;
    // Once it is the goal of the quarter its tasks are in the plan of that goal.
    const listed =
      !goal &&
      (total > 0 || (active && checkpoint.state === 'open' && checkpoint.period_end >= today));
    const repeated =
      !goal &&
      checkpoint.span !== 'half_year' &&
      (checkpoint.routine_lists > 0 ||
        (active && checkpoint.state === 'open' && checkpoint.period_end >= today));
    // A month closes on its own: only its quarter is reviewed (flow 25).
    const closed =
      checkpoint.span !== 'month' &&
      (checkpoint.state === 'reached' || checkpoint.state === 'missed');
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
      level: checkpoint.span,
      ...(checkpoint.state === 'locked'
        ? { lockedReason: t('checkpoint.opensOn', { date: day(checkpoint.opens_on) }) }
        : {}),
      ...(inside.length > 0 ? { items: inside.map(itemOf) } : {}),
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
  const current = objective.checkpoints
    .filter((row) => row.span === 'quarter' && row.period_start <= today && row.period_end >= today)
    .map(({ id }) => id);

  return (
    <Stack as="section" gap={4} aria-labelledby="objective-checkpoints">
      <Card tone="highlight">
        <Stack gap={4}>
          <Stack direction="horizontal" justify="between" align="center" gap={3} wrap>
            <Text as="h2" id="objective-checkpoints" variant="heading3">
              {t('checkpoint.title')}
            </Text>
            {active ? (
              <Stack direction="horizontal" gap={2} wrap>
                <FillCheckpoints objective={objective} list={savings.data} online={online} />
                {free.length > 0 ? (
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
            ) : null}
          </Stack>
          {objective.checkpoints.length === 0 ? (
            <Text tone="muted">{t('checkpoint.empty')}</Text>
          ) : (
            <CheckpointTimeline
              label={t('checkpoint.title')}
              items={insideOf(undefined).map(itemOf)}
              defaultOpenIds={current}
            />
          )}
        </Stack>
      </Card>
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
