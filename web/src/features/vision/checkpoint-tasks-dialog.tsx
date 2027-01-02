import { ListRow, Pagination, ProgressBar, Stack, Text } from '@mikairo/ui';
import { CircleCheck, CircleDashed } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useTaskText } from '@/features/tasks/task-text';
import { type TaskList, useTaskList } from '@/features/tasks/use-tasks';
import { DetailDialog, DetailPanel } from '@/features/today/detail/detail-dialog';
import type { Checkpoint, Objective } from '@/features/vision/use-vision';
import { visionAreaPath } from '@/features/vision/vision-area-path';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { useOnline } from '@/shared/hooks/use-online';
import { usePages } from '@/shared/hooks/use-pages';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';

/** Six a page, as every history in a dialog. */
const PAGE_SIZE = 6;

type Task = TaskList['tasks'][number];

/** Some of the tasks, each with its day, a page at a time. */
export function TaskRows({
  tasks,
  label,
  none,
  today,
  timeZone,
}: {
  tasks: readonly Task[];
  label: string;
  none: string;
  today: LocalDate;
  timeZone: string;
}) {
  const { t } = useTranslation('vision');
  const { dateOf } = useTaskText(today, timeZone);
  const { shown, pagination } = usePages(tasks, PAGE_SIZE, t('tasksDetail.pages', { list: label }));
  if (tasks.length === 0) return <Text tone="muted">{none}</Text>;
  return (
    <Stack gap={3}>
      <Stack as="ul" gap={1} aria-label={label}>
        {shown.map((task, index) => {
          const { dateLabel, lateLabel } = dateOf(task);
          const when = [dateLabel, lateLabel].filter(Boolean).join(' · ');
          return (
            <ListRow
              key={task.id}
              as="li"
              divider={index > 0}
              icon={task.done_at ? CircleCheck : CircleDashed}
              title={task.title}
              {...(when ? { description: when } : {})}
            />
          );
        })}
      </Stack>
      <Pagination {...pagination} />
    </Stack>
  );
}

/**
 * The tasks of a period of an objective, over its page: how many are done, what is left and the
 * last ones done. They are ticked in Today and changed in their own page.
 */
export function CheckpointTasksDialog({
  objective,
  checkpoint,
  today,
  timeZone,
  onClose,
}: {
  objective: Objective;
  checkpoint: Checkpoint;
  today: LocalDate;
  timeZone: string;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['vision', 'tasks']);
  const { checkpointName } = useVisionText();
  const { areaOf } = useVisionAreas();
  const list = useTaskList({ kind: 'checkpoint', id: checkpoint.id }, today, useOnline());
  const tasks = list.data?.tasks ?? [];
  const pending = tasks.filter((task) => !task.done_at);
  const done = tasks
    .filter((task) => task.done_at)
    .sort((one, other) => (other.done_at ?? '').localeCompare(one.done_at ?? ''));
  const title = t('follow.tasks', { period: checkpointName(checkpoint) });
  const figure = t('checkpoint.tasksDone', { done: done.length, total: tasks.length });
  const panel = (content: ReactNode) => (
    <DetailPanel
      loading={!list.data && !list.error}
      error={list.data ? null : list.error}
      onRetry={() => void list.refetch()}
    >
      {list.data ? content : null}
    </DetailPanel>
  );
  return (
    <DetailDialog
      title={title}
      path={[
        { label: t('title'), to: '/vision' },
        { label: areaOf(objective.area).name, to: visionAreaPath(objective.area) },
        { label: objective.title, to: `/vision/objectives/${objective.id}` },
      ]}
      detailTo={`/vision/objectives/${objective.id}/checkpoints/${checkpoint.id}`}
      detailLabel={t('tasksDetail.open')}
      onClose={onClose}
      tabs={[
        {
          value: 'pending',
          label: t('tasksDetail.pending'),
          panel: panel(
            <Stack gap={3}>
              {checkpoint.state === 'locked' ? (
                <Text tone="muted">
                  {t('checkpoint.opensOn', {
                    date: formatLocalDate(checkpoint.opens_on, i18n.language, {
                      day: 'numeric',
                      month: 'long',
                    }),
                  })}
                </Text>
              ) : null}
              <ProgressBar
                label={t('tasks:card.progress')}
                value={done.length}
                max={Math.max(tasks.length, 1)}
                tone={tasks.length > 0 && pending.length === 0 ? 'success' : 'action'}
                valueText={figure}
              />
              <TaskRows
                tasks={pending}
                label={t('tasksDetail.pending')}
                none={t('tasks:allDone')}
                today={today}
                timeZone={timeZone}
              />
            </Stack>,
          ),
        },
        {
          value: 'done',
          label: t('tasksDetail.done'),
          panel: panel(
            <TaskRows
              tasks={done}
              label={t('tasksDetail.done')}
              none={t('tasksDetail.noneDone')}
              today={today}
              timeZone={timeZone}
            />,
          ),
        },
      ]}
    />
  );
}
