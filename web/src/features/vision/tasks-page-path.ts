import type { Objective } from '@/features/vision/use-vision';

/** The list of tasks to work on now: the one of an open checkpoint, or the last one with tasks. */
export function tasksPage({ id, checkpoints }: Objective): string {
  const listed = checkpoints.filter((row) => row.tasks_count > 0 || row.goal);
  const shown = listed.find((row) => row.state === 'open') ?? listed.at(-1);
  if (!shown) return '/today';
  return shown.goal
    ? `/goals/${shown.goal}?tab=plan`
    : `/vision/objectives/${id}/checkpoints/${shown.id}`;
}
