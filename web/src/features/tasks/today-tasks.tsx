import { TaskRow } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TaskDetailDialog } from '@/features/tasks/task-detail-dialog';
import { useTaskText } from '@/features/tasks/task-text';
import type { TodayTask } from '@/features/tasks/task-ticks';
import {
  countTasks,
  taskRows,
  timeOf,
  type TodayTaskRow,
} from '@/features/tasks/today-task-groups';
import { useTaskOrganize } from '@/features/tasks/use-task-organize';
import { useTickTask } from '@/features/tasks/use-tasks';
import { nestGroups } from '@/features/today/organize/nested-groups';
import { useOrganize } from '@/features/today/organize/use-organize';
import { TodayGroupedSection } from '@/features/today/today-section';
import { useFocusAfterLeave } from '@/features/today/use-focus-after-leave';
import type { LocalDate } from '@/shared/lib/dates';

/**
 * The tasks of the day under the habits (flow 22, steps 5 and 6), filtered, grouped and sorted on
 * their own: by area, which opens and closes, and objective or goal, whose name opens its list,
 * until the person chooses otherwise. The title of a task opens its detail over the page. A late
 * task and one with no date say so in words. A task ticked here keeps its place, unless a filter by
 * status takes it away. The day's counter does not include them.
 */
export function TodayTasks({
  tasks,
  undated,
  day,
  today,
  timeZone,
}: {
  tasks: readonly TodayTask[];
  undated: readonly TodayTask[];
  /** The day on screen, for a page that shows another one. */
  day: LocalDate;
  today: LocalDate;
  timeZone: string;
}) {
  const { t } = useTranslation(['tasks', 'today']);
  const { dateOf } = useTaskText(today, timeZone);
  const tick = useTickTask();
  const [openId, setOpenId] = useState<string>();
  const rows = taskRows(tasks, undated, day);
  const { groups, grouping, section, sheet } = useOrganize({
    id: 'tasks',
    title: t('title'),
    items: rows,
    nameOf: ({ task }) => task.title,
    emptyText: t('organize.empty'),
    ...useTaskOrganize(rows, day),
  });
  useFocusAfterLeave('tasks');
  if (tasks.length === 0 && undated.length === 0) return null;
  const detail = [...tasks, ...undated].find(({ id }) => id === openId);
  const withoutDate = new Set(undated.map((task) => task.id));
  const row = ({ task, due }: TodayTaskRow) => (
    <TaskRow
      key={task.id}
      as="li"
      title={task.title}
      onTitleClick={() => setOpenId(task.id)}
      titleHint={t('today:detail.open')}
      done={Boolean(task.done_at)}
      onDoneChange={(next) => void tick(task, next)}
      {...(withoutDate.has(task.id) && !task.done_at
        ? { dateLabel: t('undated') }
        : // Late on the day on screen, as the filter says it; the detail looks at the real today.
          dateOf(task, timeOf({ task, due }, day) === 'late'))}
    />
  );
  return (
    <>
      <TodayGroupedSection
        id="tasks"
        day={day}
        title={t('title')}
        progress={t('today:sections.progress', countTasks(rows))}
        {...section}
        gap={1}
        groups={nestGroups(groups, {
          grouping,
          count: countTasks,
          render: row,
        })}
      />
      {sheet}
      {detail ? (
        <TaskDetailDialog
          task={detail}
          today={today}
          timeZone={timeZone}
          onTick={(done) => void tick(detail, done)}
          onClose={() => setOpenId(undefined)}
        />
      ) : null}
    </>
  );
}
