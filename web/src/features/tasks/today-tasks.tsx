import { TaskRow } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useTaskText } from '@/features/tasks/task-text';
import type { TodayTask } from '@/features/tasks/task-ticks';
import { useTickTask } from '@/features/tasks/use-tasks';
import { TodaySection } from '@/features/today/today-section';
import type { LocalDate } from '@/shared/lib/dates';

/** Where the list of a task is: the plan of its goal or its checkpoint. */
const listOf = (task: TodayTask) =>
  task.goal
    ? `/goals/${task.goal}?tab=plan`
    : `/vision/objectives/${task.objective ?? ''}/checkpoints/${task.checkpoint ?? ''}`;

/**
 * The tasks of the day under the habits (flow 22, steps 5 and 6): the latest first, then by name,
 * the late ones under a heading of their own. A task ticked here keeps its place. Each one has
 * the objective or goal it belongs to. The day's counter does not include them.
 */
export function TodayTasks({
  tasks,
  day,
  today,
  timeZone,
}: {
  tasks: readonly TodayTask[];
  /** The day on screen: a task due before it is late. */
  day: LocalDate;
  today: LocalDate;
  timeZone: string;
}) {
  const { t, i18n } = useTranslation(['tasks', 'today']);
  const { dateOf } = useTaskText(today, timeZone);
  const tick = useTickTask();
  if (tasks.length === 0) return null;
  // The contract lets a task have no date: it counts as due on the day on screen.
  const dueOf = (task: TodayTask) => task.due_date ?? day;
  const sorted = [...tasks].sort(
    (a, b) => dueOf(a).localeCompare(dueOf(b)) || a.title.localeCompare(b.title, i18n.language),
  );
  const rows = (items: readonly TodayTask[]) =>
    items.map((task) => (
      <TaskRow
        key={task.id}
        as="li"
        title={task.title}
        done={Boolean(task.done_at)}
        onDoneChange={(next) => void tick(task, next)}
        belongsTo={<Link to={listOf(task)}>{task.owner_title}</Link>}
        {...dateOf(task)}
      />
    ));
  const late = sorted.filter((task) => dueOf(task) < day);
  return (
    <TodaySection
      id="tasks"
      title={t('title')}
      progress={t('today:sections.progress', {
        done: tasks.filter((task) => task.done_at).length,
        total: tasks.length,
      })}
      gap={1}
      groups={
        late.length > 0
          ? [
              { key: 'late', path: [t('todayGroups.late')], items: rows(late) },
              {
                key: 'due',
                path: [t('todayGroups.due')],
                items: rows(sorted.filter((task) => dueOf(task) >= day)),
              },
            ]
          : [{ key: 'due', items: rows(sorted) }]
      }
    />
  );
}
