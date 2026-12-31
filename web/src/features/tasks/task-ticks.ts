import type { components } from '@/shared/api/schema.gen';
import { db } from '@/shared/offline/db';
import { writeLocal } from '@/shared/offline/outbox';

export type Task = components['schemas']['Task'];
export type TodayTask = components['schemas']['TodayTask'];

/** What a tick needs of a task: a row of a list and one of Today both have it. */
export type Tickable = Pick<
  Task,
  'checkpoint' | 'description' | 'done_at' | 'due_date' | 'goal' | 'id' | 'title'
>;

/**
 * Ticks or unticks a task on this device and queues it for `/sync/push`, with or without a
 * connection (flow 22, step 7). Answers when it was done, or `null` once pending again.
 */
export async function tickTaskLocally(
  task: Tickable,
  done: boolean,
  now: Date = new Date(),
): Promise<string | null> {
  const at = now.toISOString();
  const doneAt = done ? at : null;
  const stored = await db.tasks.get(task.id);
  const row: Task = {
    stage: null,
    position: 0,
    created_at: at,
    ...stored,
    id: task.id,
    checkpoint: task.checkpoint,
    goal: task.goal,
    title: task.title,
    description: task.description,
    due_date: task.due_date,
    done_at: doneAt,
    updated_at: at,
  };
  await writeLocal('task', 'upsert', row, { id: task.id, done, updated_at: at });
  return doneAt;
}

/** The tasks the API answered with the ticks still in the outbox on top. */
export async function withPendingTicks<T extends { id: string; done_at: string | null }>(
  tasks: readonly T[],
): Promise<T[]> {
  const pending = await db.outbox.where('entity').equals('task').toArray();
  const ticks = new Map(pending.map((entry) => [entry.id, entry]));
  return tasks.map((task) => {
    const tick = ticks.get(task.id);
    if (!tick) return task;
    return { ...task, done_at: tick.data.done ? tick.updated_at : null };
  });
}
