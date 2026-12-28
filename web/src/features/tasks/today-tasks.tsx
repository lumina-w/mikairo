import { Disclosure, Stack, TaskRow, Text } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useTaskText } from '@/features/tasks/task-text';
import type { TodayTask } from '@/features/tasks/task-ticks';
import { useTickTask } from '@/features/tasks/use-tasks';
import type { LocalDate } from '@/shared/lib/dates';

/** Where the list of a task is: the plan of its goal or its checkpoint. */
const listOf = (task: TodayTask) =>
  task.goal
    ? `/goals/${task.goal}?tab=plan`
    : `/vision/objectives/${task.objective ?? ''}/checkpoints/${task.checkpoint ?? ''}`;

/**
 * The tasks of the day under the habits (flow 22, steps 5 and 6): the late ones first, each with
 * the objective or goal it belongs to, and the ones with no date in a closed group (flow 27). The
 * day's counter does not include them.
 */
export function TodayTasks({
  tasks,
  undated,
  today,
  timeZone,
}: {
  tasks: readonly TodayTask[];
  undated: readonly TodayTask[];
  today: LocalDate;
  timeZone: string;
}) {
  const { t, i18n } = useTranslation('tasks');
  const { dateOf } = useTaskText(today, timeZone);
  const tick = useTickTask();
  if (tasks.length === 0 && undated.length === 0) return null;
  const sorted = [...tasks].sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? ''));
  const rows = (list: readonly TodayTask[]) => (
    <Stack as="ul" gap={1}>
      {list.map((task) => (
        <TaskRow
          key={task.id}
          as="li"
          divider
          title={task.title}
          done={Boolean(task.done_at)}
          onDoneChange={(next) => void tick(task, next)}
          belongsTo={<Link to={listOf(task)}>{task.owner_title}</Link>}
          {...dateOf(task)}
        />
      ))}
    </Stack>
  );
  return (
    <Stack as="section" gap={3} aria-labelledby="today-tasks">
      <Text as="h2" id="today-tasks" variant="heading2">
        {t('title')}
      </Text>
      {sorted.length > 0 ? rows(sorted) : null}
      {undated.length > 0 ? (
        <Disclosure
          label={t('undated')}
          headingLevel={3}
          count={undated.filter((task) => !task.done_at).length}
          locale={i18n.language}
        >
          {rows(undated)}
        </Disclosure>
      ) : null}
    </Stack>
  );
}
