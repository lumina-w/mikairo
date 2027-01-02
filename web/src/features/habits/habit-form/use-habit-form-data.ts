import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useVision, type Vision } from '@/features/vision/use-vision';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';

export type Label = components['schemas']['Label'];
export type Goal = components['schemas']['Goal'];
type SubcategoryCreate = components['schemas']['SubcategoryCreate'];

export function useLabels() {
  return useQuery({
    queryKey: queryKeys.labels.list(),
    queryFn: () => unwrap(api.GET('/labels', { params: { query: { page_size: 100 } } })),
    select: (page) => page.results,
  });
}

/** Creates a label (flow 06): `label_name_taken` carries `existing_id`, which the form offers. */
export function useCreateLabel() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => unwrap(api.POST('/labels', { body: { name } })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.labels.all }),
  });
}

/** Creates an "Otro" subcategory, then reloads the tree that lists it. */
export function useCreateSubcategory() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: SubcategoryCreate) => unwrap(api.POST('/subcategories', { body })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.categories.all }),
  });
}

/** A renamed or deleted node of the person's tree shows in the habits, the views and the reports. */
function useOwnNodeChanged() {
  const client = useQueryClient();
  return () =>
    Promise.all(
      [
        queryKeys.labels.all,
        queryKeys.categories.all,
        queryKeys.habits.all,
        queryKeys.views.all,
        queryKeys.reports.all,
      ].map((queryKey) => client.invalidateQueries({ queryKey })),
    );
}

export function useRenameLabel() {
  const changed = useOwnNodeChanged();
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      unwrap(api.PATCH('/labels/{id}', { params: { path: { id } }, body: { name } })),
    onSuccess: changed,
  });
}

/** Deletes a label: its habits stay, without it (R23). */
export function useDeleteLabel() {
  const changed = useOwnNodeChanged();
  return useMutation({
    mutationFn: (id: string) => unwrap(api.DELETE('/labels/{id}', { params: { path: { id } } })),
    onSuccess: changed,
  });
}

export function useRenameSubcategory() {
  const changed = useOwnNodeChanged();
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      unwrap(api.PATCH('/subcategories/{id}', { params: { path: { id } }, body: { name } })),
    onSuccess: changed,
  });
}

/** Deletes an "Otro" subcategory; the API refuses it while an active habit uses it (R22). */
export function useDeleteSubcategory() {
  const changed = useOwnNodeChanged();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/subcategories/{id}', { params: { path: { id } } })),
    onSuccess: changed,
  });
}

/** The user's goals, of which the form offers the open ones of the habit's branch. */
export function useGoals(enabled = true) {
  return useQuery({
    queryKey: queryKeys.goals.list(),
    queryFn: () => unwrap(api.GET('/goals')),
    enabled,
  });
}

/**
 * The checkpoint a habit plans, read from the vision as the list of habits does: the one of this
 * year, or the one before or after it. Nothing while it loads or when it cannot be read.
 */
export function useHabitCheckpoint(id: string | null | undefined, today: string, online: boolean) {
  const year = id && today ? Number(today.slice(0, 4)) : 0;
  const find = (vision: Vision | null | undefined) =>
    vision?.objectives.flatMap(({ checkpoints }) => checkpoints).find((item) => item.id === id);
  const current = useVision(year, today, online).data;
  const elsewhere = year > 0 && current !== undefined && !find(current);
  const previous = useVision(elsewhere ? year - 1 : 0, today, online).data;
  const next = useVision(elsewhere ? year + 1 : 0, today, online).data;
  return find(current) ?? find(previous) ?? find(next);
}

/** A goal a habit of `area` can join on `today`: active and not over (flow 06). */
export function isOpenGoalOf(goal: Goal, area: string, today: string): boolean {
  return goal.area === area && goal.status === 'active' && goal.period_end >= today;
}
