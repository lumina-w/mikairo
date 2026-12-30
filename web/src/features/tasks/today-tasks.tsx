import { TaskRow } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useAreaName } from '@/features/categories/use-area-name';
import { TaskDetailDialog } from '@/features/tasks/task-detail-dialog';
import { useTaskText } from '@/features/tasks/task-text';
import type { TodayTask } from '@/features/tasks/task-ticks';
import { countTasks, groupTodayTasks } from '@/features/tasks/today-task-groups';
import { useTickTask } from '@/features/tasks/use-tasks';
import { TodayGroupedSection } from '@/features/today/today-section';
import type { LocalDate } from '@/shared/lib/dates';

/**
 * The tasks of the day under the habits (flow 22, steps 5 and 6), by area, which opens and
 * closes, and objective or goal, whose name opens its list. The title of a task opens its detail over
 * the page. A late task and one with no date say so in words. A task ticked here keeps its place. The day's counter does not include them.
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
  const { t, i18n } = useTranslation(['tasks', 'today']);
  const { dateOf } = useTaskText(today, timeZone);
  const areaName = useAreaName();
  const tick = useTickTask();
  const [openId, setOpenId] = useState<string>();
  if (tasks.length === 0 && undated.length === 0) return null;
  const detail = [...tasks, ...undated].find(({ id }) => id === openId);
  const withoutDate = new Set(undated.map((task) => task.id));
  const row = (task: TodayTask) => (
    <TaskRow
      key={task.id}
      as="li"
      title={task.title}
      onTitleClick={() => setOpenId(task.id)}
      titleHint={t('today:detail.open')}
      done={Boolean(task.done_at)}
      onDoneChange={(next) => void tick(task, next)}
      {...(withoutDate.has(task.id) && !task.done_at ? { dateLabel: t('undated') } : dateOf(task))}
    />
  );
  return (
    <>
      <TodayGroupedSection
        id="tasks"
        day={day}
        title={t('title')}
        progress={t('today:sections.progress', countTasks(tasks, undated))}
        gap={1}
        groups={groupTodayTasks(tasks, undated, { today, areaName, locale: i18n.language }).map(
          ({ key, name, to, done, total, owners }) => ({
            key,
            ...(name ? { label: name, link: <Link to={to} /> } : {}),
            done,
            total,
            subgroups: owners.map((owner) => ({
              key: owner.key,
              heading: { label: owner.title, link: <Link to={owner.to} /> },
              items: owner.tasks.map(row),
            })),
          }),
        )}
      />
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
