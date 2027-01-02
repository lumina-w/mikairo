import type { TaskList, TaskOwner } from '@/features/tasks/use-tasks';
import { isOpen } from '@/features/vision/objective-status';
import type { LocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/** The days a list accepts and whether it can still change, from the pulled rows (flow 22). */
export async function periodOf({ kind, id }: TaskOwner, today: LocalDate) {
  if (kind === 'goal') {
    const goal = await db.goals.get(id);
    return goal
      ? { first: goal.period_start, last: goal.deadline, open: goal.status === 'active' }
      : null;
  }
  const checkpoint = await db.checkpoints.get(id);
  const objective = checkpoint ? await db.objectives.get(checkpoint.objective) : undefined;
  if (!checkpoint || !objective) return null;
  return {
    first: checkpoint.period_start,
    last: [checkpoint.period_end, objective.deadline].sort()[0] ?? checkpoint.period_end,
    open:
      checkpoint.result === 'pending' &&
      checkpoint.opens_on <= today &&
      checkpoint.period_end >= today &&
      isOpen(objective.status),
  };
}

/** The task list pulled to this device, as the API answers it, or `null` when it has none. */
export async function localTaskList(owner: TaskOwner, today: LocalDate): Promise<TaskList | null> {
  const period = await periodOf(owner, today);
  if (!period) return null;
  const [stages, tasks] = await Promise.all([
    db.task_stages.where(owner.kind).equals(owner.id).sortBy('position'),
    db.tasks.where(owner.kind).equals(owner.id).sortBy('position'),
  ]);
  return {
    checkpoint: owner.kind === 'checkpoint' ? owner.id : null,
    goal: owner.kind === 'goal' ? owner.id : null,
    editable: period.open,
    first_day: period.first,
    last_day: period.last,
    stages,
    tasks,
  };
}
