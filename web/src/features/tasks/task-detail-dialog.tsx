import { ListRow, Stack, Text } from '@mikairo/ui';
import { CalendarDays, Check, CircleCheck, Pencil, Undo2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTaskText } from '@/features/tasks/task-text';
import type { TodayTask } from '@/features/tasks/task-ticks';
import { taskListPath } from '@/features/tasks/today-task-groups';
import { DetailDialog } from '@/features/today/detail/detail-dialog';
import { useObjective } from '@/features/vision/use-vision';
import { useVisionText } from '@/features/vision/vision-format';
import { useOnline } from '@/shared/hooks/use-online';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';

/**
 * The detail of a task (flow 22): its description, its day, whether it is done and what it belongs
 * to. From Today its link goes to the list, which has the rest of its actions; from that list, to the
 * objective or the goal, and it can also be edited.
 */
export function TaskDetailDialog({
  task,
  today,
  timeZone,
  inList = false,
  onTick,
  onEdit,
  onClose,
}: {
  task: TodayTask;
  today: LocalDate;
  timeZone: string;
  /** Opened from the list of its checkpoint or its goal. */
  inList?: boolean;
  /** Left out, the list takes no ticks. */
  onTick?: (done: boolean) => void;
  /** Left out, the task cannot change. */
  onEdit?: () => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['tasks', 'goals', 'vision']);
  const { dateOf } = useTaskText(today, timeZone);
  const { checkpointName } = useVisionText();
  // Today brings the objective of a checkpoint, not its name: the link under it works without it.
  const objective = useObjective(
    (task.checkpoint && task.objective) || undefined,
    today,
    useOnline(),
  );
  const checkpoint = objective.data?.checkpoints.find(({ id }) => id === task.checkpoint);
  const list = taskListPath([task]);
  const done = Boolean(task.done_at);
  const lines = (task.description ?? '').split('\n').filter((line) => line.trim());
  const { dateLabel, lateLabel }: { dateLabel?: string; lateLabel?: string } = dateOf(task);
  return (
    <DetailDialog
      title={task.title}
      path={
        task.goal
          ? [
              { label: t('goals:title'), to: '/goals' },
              { label: task.owner_title, to: list },
            ]
          : [
              { label: t('vision:title'), to: '/vision' },
              ...(task.objective
                ? [{ label: task.owner_title, to: `/vision/objectives/${task.objective}` }]
                : []),
              ...(checkpoint ? [{ label: checkpointName(checkpoint), to: list }] : []),
            ]
      }
      detailTo={
        !inList
          ? list
          : task.goal
            ? `/goals/${task.goal}`
            : `/vision/objectives/${task.objective ?? ''}`
      }
      detailLabel={t(task.goal ? 'detail.goal' : 'detail.checkpoint')}
      action={
        onTick && {
          label: t(done ? 'detail.undo' : 'detail.markDone'),
          icon: done ? Undo2 : Check,
          onSelect: () => onTick(!done),
        }
      }
      secondary={onEdit && { label: t('row.edit'), icon: Pencil, onSelect: onEdit }}
      onClose={onClose}
      tabs={[
        {
          value: 'task',
          label: task.title,
          panel: (
            <Stack gap={3}>
              {lines.length > 0 ? (
                <Stack gap={1}>
                  {lines.map((line, index) => (
                    <Text key={index}>{line}</Text>
                  ))}
                </Stack>
              ) : null}
              <Stack as="ul" gap={1}>
                <ListRow
                  as="li"
                  icon={CalendarDays}
                  title={t('form.date')}
                  value={
                    task.due_date
                      ? formatLocalDate(task.due_date, i18n.language, {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })
                      : t('undated')
                  }
                />
                <ListRow
                  as="li"
                  icon={CircleCheck}
                  title={t('detail.status')}
                  value={(done ? dateLabel : lateLabel) ?? t('detail.pending')}
                />
              </Stack>
            </Stack>
          ),
        },
      ]}
    />
  );
}
