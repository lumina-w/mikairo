import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { localObjectives, localVision } from '@/features/vision/local-vision';
import { api, unwrap } from '@/shared/api/client';
import { newIdempotencyKey } from '@/shared/api/idempotency';
import { isApiError } from '@/shared/api/problem';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import type { LocalDate } from '@/shared/lib/dates';

type Schemas = components['schemas'];
export type Vision = Schemas['Vision'];
export type Objective = Schemas['Objective'];
export type ObjectiveCreate = Schemas['ObjectiveCreate'];
export type ObjectiveUpdate = Schemas['ObjectiveUpdate'];
export type ObjectiveReadingInput = Schemas['ObjectiveReadingInput'];
export type Checkpoint = Schemas['Checkpoint'];
export type CheckpointInput = Schemas['CheckpointInput'];
export type CheckpointUpdate = Schemas['CheckpointUpdate'];

/** What a multipart body of the vision sends; the contract types its binary part as a string. */
const imageBody = (image: Blob) => ({
  body: { image: '' },
  bodySerializer: () => {
    const form = new FormData();
    form.append('image', image, 'image.jpg');
    return form;
  },
});

/**
 * The vision of a year, `null` when there is none. Without a connection it is the last one read, or
 * the one pulled to this device when it was never opened (flow 21, offline reading).
 */
export function useVision(year: number, today: LocalDate, online: boolean) {
  const query = useQuery({
    queryKey: queryKeys.vision.year(year),
    queryFn: async () => {
      try {
        return await unwrap(api.GET('/visions/{year}', { params: { path: { year } } }));
      } catch (error) {
        if (isApiError(error) && error.status === 404) return null;
        throw error;
      }
    },
    enabled: online && year > 0,
  });
  const local = useLiveQuery(() => localVision(year, today), [year, today]);
  return {
    data: query.data === undefined && !online ? local : query.data,
    error: query.error,
    refetch: query.refetch,
  };
}

/** One objective, read as `useVision` reads the year. */
export function useObjective(id: string | undefined, today: LocalDate, online: boolean) {
  const query = useQuery({
    queryKey: queryKeys.vision.objective(id ?? ''),
    queryFn: () => unwrap(api.GET('/objectives/{id}', { params: { path: { id: id ?? '' } } })),
    enabled: online && Boolean(id),
  });
  const local = useLiveQuery(
    async () => (await localObjectives(today)).find((objective) => objective.id === id),
    [id, today],
  );
  return {
    data: query.data === undefined && !online ? local : query.data,
    error: query.error,
    refetch: query.refetch,
  };
}

/** The values recorded for an objective, newest day first. */
export function useObjectiveReadings(id: string, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.vision.readings(id),
    queryFn: () => unwrap(api.GET('/objectives/{id}/readings', { params: { path: { id } } })),
    enabled,
  });
}

const refreshVision = (client: QueryClient) =>
  client.invalidateQueries({ queryKey: queryKeys.vision.all });

/** Creates the vision of a year or edits its phrase, then its cover when it changed. */
export function useSaveVision() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({
      year,
      phrase,
      cover,
    }: {
      year: number;
      phrase: string | null;
      /** `undefined` keeps the saved cover, `null` removes it. */
      cover: Blob | null | undefined;
    }) => {
      const params = { path: { year } };
      const vision = await unwrap(api.PUT('/visions/{year}', { params, body: { phrase } }));
      if (cover === undefined) return vision;
      return unwrap(
        cover
          ? api.PUT('/visions/{year}/cover', { params, ...imageBody(cover) })
          : api.DELETE('/visions/{year}/cover', { params }),
      );
    },
    // The phrase may be saved even when the cover fails.
    onSettled: () => refreshVision(client),
  });
}

function addImage(id: string, image: Blob): Promise<Objective> {
  return unwrap(
    api.POST('/objectives/{id}/images', { params: { path: { id } }, ...imageBody(image) }),
  );
}

/**
 * Creates an objective with its checkpoints, then sends its images one by one. An image that fails
 * does not undo the objective: `failedImages` says how many are missing.
 */
export function useCreateObjective() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({
      year,
      body,
      images,
    }: {
      year: number;
      body: ObjectiveCreate;
      images: readonly Blob[];
    }) => {
      const objective = await unwrap(
        api.POST('/visions/{year}/objectives', {
          params: { path: { year }, header: { 'Idempotency-Key': newIdempotencyKey() } },
          body,
        }),
      );
      let failedImages = 0;
      for (const image of images) {
        try {
          await addImage(objective.id, image);
        } catch {
          failedImages += 1;
        }
      }
      return { objective, failedImages };
    },
    onSuccess: () => refreshVision(client),
  });
}

/** A write that answers the whole objective, which replaces the cached one. */
function useObjectiveWrite<Input>(write: (input: Input) => Promise<Objective>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSuccess: (objective) => {
      client.setQueryData(queryKeys.vision.objective(objective.id), objective);
      return refreshVision(client);
    },
  });
}

export const useUpdateObjective = () =>
  useObjectiveWrite(({ id, body }: { id: string; body: ObjectiveUpdate }) =>
    unwrap(api.PATCH('/objectives/{id}', { params: { path: { id } }, body })),
  );

export type ObjectiveMove = 'achieve' | 'drop' | 'reopen';

/** Marks an objective as achieved, drops it or brings it back. */
export const useMoveObjective = () =>
  useObjectiveWrite(({ id, move, note }: { id: string; move: ObjectiveMove; note?: string }) => {
    const params = { path: { id } };
    if (move === 'achieve')
      return unwrap(api.POST('/objectives/{id}/achieve', { params, body: {} }));
    if (move === 'drop')
      return unwrap(api.POST('/objectives/{id}/drop', { params, body: { note: note || null } }));
    return unwrap(api.POST('/objectives/{id}/reopen', { params }));
  });

export const useAddObjectiveImage = () =>
  useObjectiveWrite(({ id, image }: { id: string; image: Blob }) => addImage(id, image));

export const useAddCheckpoint = () =>
  useObjectiveWrite(({ id, body }: { id: string; body: CheckpointInput }) =>
    unwrap(api.POST('/objectives/{id}/checkpoints', { params: { path: { id } }, body })),
  );

export const useUpdateCheckpoint = () =>
  useObjectiveWrite(({ id, body }: { id: string; body: CheckpointUpdate }) =>
    unwrap(api.PATCH('/checkpoints/{id}', { params: { path: { id } }, body })),
  );

/** Links and unlinks habits of a checkpoint, each habit in its own request. */
export function useLinkHabits() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({
      checkpoint,
      link,
      unlink,
    }: {
      checkpoint: string;
      link: readonly string[];
      unlink: readonly string[];
    }) => {
      const set = (id: string, value: string | null) =>
        unwrap(
          api.PATCH('/habits/{id}', {
            params: { path: { id } },
            body: { checkpoint: value, month_days_confirmed: false },
          }),
        );
      for (const id of unlink) await set(id, null);
      for (const id of link) await set(id, checkpoint);
    },
    onSettled: () =>
      Promise.all([
        refreshVision(client),
        client.invalidateQueries({ queryKey: queryKeys.habits.all }),
      ]),
  });
}

/** A write with no answer that changes what the vision shows. */
function useRemoval(remove: (id: string) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: remove, onSuccess: () => refreshVision(client) });
}

/** Deletes an objective. Its own queries stay as they are: the page still open would get a 404. */
export function useDeleteObjective() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/objectives/{id}', { params: { path: { id } } })),
    onSuccess: (_answer, id) =>
      client.invalidateQueries({
        queryKey: queryKeys.vision.all,
        predicate: (query) => !query.queryKey.includes(id),
      }),
  });
}

export const useDeleteCheckpoint = () =>
  useRemoval((id) => unwrap(api.DELETE('/checkpoints/{id}', { params: { path: { id } } })));
export const useDeleteVisionImage = () =>
  useRemoval((id) => unwrap(api.DELETE('/vision-images/{id}', { params: { path: { id } } })));
export const useDeleteObjectiveReading = () =>
  useRemoval((id) => unwrap(api.DELETE('/objective-readings/{id}', { params: { path: { id } } })));

/** Records the value of a day; a second value on the same day replaces the first. */
export function useRecordObjectiveReading() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: ObjectiveReadingInput }) =>
      unwrap(api.POST('/objectives/{id}/readings', { params: { path: { id } }, body })),
    onSuccess: () => refreshVision(client),
  });
}
