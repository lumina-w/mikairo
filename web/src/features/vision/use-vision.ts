import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { type BoardStatus, placeObjective } from '@/features/vision/board-order';
import { localObjectives, localVision, localVisionYears } from '@/features/vision/local-vision';
import { api, unwrap } from '@/shared/api/client';
import { newIdempotencyKey } from '@/shared/api/idempotency';
import { isApiError } from '@/shared/api/problem';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import type { LocalDate } from '@/shared/lib/dates';

type Schemas = components['schemas'];
export type Vision = Schemas['Vision'];
export type VisionOverview = Schemas['VisionOverview'];
export type Objective = Schemas['Objective'];
export type ObjectiveCreate = Schemas['ObjectiveCreate'];
export type ObjectiveUpdate = Schemas['ObjectiveUpdate'];
export type ObjectiveProgress = Schemas['ObjectiveProgress'];
export type Checkpoint = Schemas['Checkpoint'];
export type CheckpointInput = Schemas['CheckpointInput'];
export type CheckpointUpdate = Schemas['CheckpointUpdate'];

/** What a multipart body of the vision sends; the contract types its binary part as a string. */
const imageBody = <Words extends Record<string, string>>(image: Blob, words: Words) => ({
  body: { image: '', ...words },
  bodySerializer: () => {
    const form = new FormData();
    form.append('image', image, 'image.jpg');
    for (const [name, text] of Object.entries(words)) form.append(name, text);
    return form;
  },
});

/** An image of an objective not saved yet: both texts are mandatory (flow 21). */
export interface NewImage {
  blob: Blob;
  title: string;
  description: string;
}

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

/** The years with a vision; those pulled to this device until the API answers. */
export function useVisionYears(online: boolean): readonly number[] {
  const { data } = useQuery({
    queryKey: queryKeys.vision.years(),
    queryFn: () => unwrap(api.GET('/visions')),
    enabled: online,
  });
  const local = useLiveQuery(localVisionYears, []);
  return data?.years ?? local ?? [];
}

/** The year at a glance (flow 28); without a connection, the last answer read. */
export function useVisionOverview(year: number, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.vision.overview(year),
    queryFn: () => unwrap(api.GET('/visions/{year}/overview', { params: { path: { year } } })),
    enabled,
  });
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

/** How an objective advances in each module, read only (flow 27, step 5). */
export function useObjectiveProgress(id: string, online: boolean) {
  return useQuery({
    queryKey: queryKeys.vision.progress(id),
    queryFn: () => unwrap(api.GET('/objectives/{id}/progress', { params: { path: { id } } })),
    enabled: online,
  });
}

const refreshVision = (client: QueryClient) =>
  client.invalidateQueries({ queryKey: queryKeys.vision.all });

/** Creates the vision of a year or edits its title and phrase, then its cover when it changed. */
export function useSaveVision() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({
      year,
      title,
      phrase,
      cover,
    }: {
      year: number;
      title: string | null;
      phrase: string | null;
      /** `undefined` keeps the saved cover, `null` removes it. */
      cover: Blob | null | undefined;
    }) => {
      const params = { path: { year } };
      const vision = await unwrap(api.PUT('/visions/{year}', { params, body: { title, phrase } }));
      if (cover === undefined) return vision;
      return unwrap(
        cover
          ? api.PUT('/visions/{year}/cover', { params, ...imageBody(cover, {}) })
          : api.DELETE('/visions/{year}/cover', { params }),
      );
    },
    // The words may be saved even when the cover fails.
    onSettled: () => refreshVision(client),
  });
}

function addImage(id: string, { blob, ...words }: NewImage): Promise<Objective> {
  return unwrap(
    api.POST('/objectives/{id}/images', { params: { path: { id } }, ...imageBody(blob, words) }),
  );
}

/**
 * Creates an objective with its checkpoints, then sends its cover. A cover that fails does not undo
 * the objective: `imageFailed` says so.
 */
export function useCreateObjective() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({
      year,
      body,
      image,
    }: {
      year: number;
      body: ObjectiveCreate;
      image: NewImage | undefined;
    }) => {
      const objective = await unwrap(
        api.POST('/visions/{year}/objectives', {
          params: { path: { year }, header: { 'Idempotency-Key': newIdempotencyKey() } },
          body,
        }),
      );
      let imageFailed = false;
      if (image)
        try {
          await addImage(objective.id, image);
        } catch {
          imageFailed = true;
        }
      return { objective, imageFailed };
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

export interface CardMove {
  id: string;
  status: BoardStatus;
  /** The card it goes before; last in the column without one. */
  before?: string | undefined;
}

/**
 * Takes a card to a column or to another place of its own (flow 27, step 2). The board shows it at
 * once and goes back to what the server has when it refuses it. Moves go out one at a time.
 */
export function useMoveCard(year: number) {
  const client = useQueryClient();
  const key = queryKeys.vision.year(year);
  const mutationKey = ['vision', 'move', year];
  return useMutation({
    mutationKey,
    scope: { id: `vision-move-${year}` },
    mutationFn: ({ id, status, before }: CardMove) =>
      unwrap(
        api.POST('/objectives/{id}/move', {
          params: { path: { id } },
          body: { status, ...(before ? { before } : {}) },
        }),
      ),
    onMutate: ({ id, status, before }) => {
      void client.cancelQueries({ queryKey: key });
      client.setQueryData<Vision | null>(
        key,
        (vision) =>
          vision && {
            ...vision,
            objectives: placeObjective(vision.objectives, id, status, before),
          },
      );
    },
    onSettled: () =>
      // The last move brings what the server has, refused or not.
      client.isMutating({ mutationKey }) === 1 ? refreshVision(client) : undefined,
  });
}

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
  useObjectiveWrite(({ id, image }: { id: string; image: NewImage }) => addImage(id, image));

export const useAddCheckpoint = () =>
  useObjectiveWrite(({ id, body }: { id: string; body: CheckpointInput }) =>
    unwrap(api.POST('/objectives/{id}/checkpoints', { params: { path: { id } }, body })),
  );

/** Adds several checkpoints of an objective in one request: all of them or none. */
export const useAddCheckpoints = () =>
  useObjectiveWrite(({ id, checkpoints }: { id: string; checkpoints: CheckpointInput[] }) =>
    unwrap(
      api.POST('/objectives/{id}/checkpoints/bulk', {
        params: { path: { id } },
        body: { checkpoints },
      }),
    ),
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

/** Saves what an image of an objective is for. */
export function useDescribeVisionImage() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; title: string; description: string }) =>
      unwrap(api.PATCH('/vision-images/{id}', { params: { path: { id } }, body })),
    onSuccess: () => refreshVision(client),
  });
}
