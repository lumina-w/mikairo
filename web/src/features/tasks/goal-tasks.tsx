import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import type { Goal } from '@/features/goals/use-goals';
import { TaskActions } from '@/features/tasks/task-actions';
import { TaskBoard, type TaskSubject } from '@/features/tasks/task-board';
import { useTaskList } from '@/features/tasks/use-tasks';
import { useVisionText } from '@/features/vision/vision-format';
import type { LocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/** The tasks of a goal, first in its Plan tab (flow 22): the same list as a checkpoint's. */
export function GoalTasks({
  goal,
  today,
  timeZone,
  online,
}: {
  goal: Goal;
  today: LocalDate;
  timeZone: string;
  online: boolean;
}) {
  const { t } = useTranslation(['tasks', 'today']);
  const owner = { kind: 'goal' as const, id: goal.id };
  const list = useTaskList(owner, today, online);
  const { checkpointName } = useVisionText();
  // A goal of the vision can send what it did not finish to a later checkpoint of its objective.
  const later = useLiveQuery(async () => {
    const own = goal.checkpoint ? await db.checkpoints.get(goal.checkpoint) : undefined;
    if (!own) return [];
    const siblings = await db.checkpoints.where('objective').equals(own.objective).toArray();
    return siblings
      .filter(
        (row) =>
          row.id !== own.id &&
          row.result === 'pending' &&
          row.opens_on <= today &&
          row.period_end >= today,
      )
      .sort((a, b) => a.period_start.localeCompare(b.period_start));
  }, [goal.checkpoint, today]);
  if (!list.data) return null;
  const total = list.data.tasks.length;
  const done = list.data.tasks.filter((task) => task.done_at).length;
  return (
    <TaskBoard
      owner={owner}
      list={list.data}
      subject={{
        area: goal.area as TaskSubject['area'],
        objective: goal.objective?.id ?? null,
        owner_title: goal.title,
      }}
      targets={(later ?? []).map((row) => ({ id: row.id, name: checkpointName(row) }))}
      progress={total > 0 ? t('today:sections.progress', { done, total }) : undefined}
      controls={
        <TaskActions
          owner={owner}
          list={list.data}
          today={today}
          timeZone={timeZone}
          online={online}
        />
      }
      today={today}
      timeZone={timeZone}
      online={online}
    />
  );
}
