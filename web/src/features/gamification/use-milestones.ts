import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import type { MilestoneVariant } from '@/shared/ui/organisms/milestone-dialog';
import { db } from '@/shared/offline/db';

type Milestone = components['schemas']['Milestone'];
type Habit = components['schemas']['Habit'];

export const MILESTONE_THRESHOLDS = [7, 14, 30, 90, 180, 365] as const;

export interface QueuedMilestone {
  milestone: Milestone;
  variant: MilestoneVariant;
  nextDays: number | null;
}

/** Next threshold after the one reached (R9), or null after 365. */
export function nextThreshold(days: number): number | null {
  return MILESTONE_THRESHOLDS.find((threshold) => threshold > days) ?? null;
}

/** Build, quit or consolidated (R8: 30 met periods archive the habit as consolidated). */
export function milestoneVariant(milestone: Milestone, habit: Habit | undefined): MilestoneVariant {
  if (habit?.archived_reason === 'auto_consolidated' && milestone.threshold_days === 30) {
    return 'consolidated';
  }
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
      nextDays: nextThreshold(milestone.threshold_days),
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
