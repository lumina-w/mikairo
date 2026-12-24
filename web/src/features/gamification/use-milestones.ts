import type { MilestoneDialogVariant } from '@mikairo/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import { db } from '@/shared/offline/db';

type Milestone = components['schemas']['Milestone'];
type Habit = components['schemas']['Habit'];
type MilestoneUnit = components['schemas']['MilestoneUnit'];

/** R9 by frequency (flow 18), as `GET /meta/enums` serves them. */
export const MILESTONE_THRESHOLDS: Record<MilestoneUnit, readonly number[]> = {
  days: [7, 14, 30, 90, 180, 365],
  weeks: [4, 12, 26, 52],
  months: [3, 6, 12],
};

export interface QueuedMilestone {
  milestone: Milestone;
  variant: MilestoneDialogVariant;
  nextDays: number | null;
}

/** Next threshold of `unit` after the one reached (R9), or null after the last. */
export function nextThreshold(unit: MilestoneUnit, reached: number): number | null {
  return MILESTONE_THRESHOLDS[unit].find((threshold) => threshold > reached) ?? null;
}

/** Build or quit, after the habit's kind. */
export function milestoneVariant(
  _milestone: Milestone,
  habit: Habit | undefined,
): MilestoneDialogVariant {
  return habit?.kind === 'negative' ? 'quit' : 'build';
}

/**
 * Unseen milestones, oldest first, shown one at a time (11a to 11c). The
 * server list refreshes the local table when online; the queue reads Dexie.
 */
export function useMilestoneQueue(online: boolean) {
  const client = useQueryClient();
  const remote = useQuery({
    queryKey: queryKeys.milestones.list({ unseen: true }),
    queryFn: () => unwrap(api.GET('/milestones', { params: { query: { unseen: true } } })),
    enabled: online,
  });
  // A milestone already seen on this device stays seen, even if a cached server page says otherwise.
  useEffect(() => {
    const results = remote.data?.results;
    if (!results) return;
    void db.transaction('rw', db.milestones, async () => {
      const local = await db.milestones.bulkGet(results.map((m) => m.id));
      await db.milestones.bulkPut(
        results.map((m, index) => ({ ...m, seen_at: local[index]?.seen_at ?? m.seen_at })),
      );
    });
  }, [remote.data]);

  const queue = useLiveQuery(async () => {
    const unseen = (await db.milestones.toArray())
      .filter((m) => m.seen_at === null)
      .sort((a, b) => a.achieved_at.localeCompare(b.achieved_at));
    const habits = await db.habits.bulkGet(unseen.map((m) => m.habit));
    return unseen.map<QueuedMilestone>((milestone, index) => ({
      milestone,
      variant: milestoneVariant(milestone, habits[index]),
      nextDays: nextThreshold(milestone.threshold_unit, milestone.threshold),
    }));
  }, []);

  const seen = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.POST('/milestones/{id}/seen', { params: { path: { id } } })),
    onMutate: async (id) => {
      await db.milestones.update(id, { seen_at: new Date().toISOString() });
    },
    onSuccess: async (milestone) => {
      await db.milestones.put(milestone);
      await client.invalidateQueries({ queryKey: queryKeys.milestones.all });
    },
  });

  return { queue: queue ?? [], markSeen: (id: string) => seen.mutate(id) };
}
