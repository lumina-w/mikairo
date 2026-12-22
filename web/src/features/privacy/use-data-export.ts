import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { api, unwrap } from '@/shared/api/client';
import { newIdempotencyKey } from '@/shared/api/idempotency';
import type { components } from '@/shared/api/schema.gen';

type DataExport = components['schemas']['DataExport'];

export const EXPORT_POLL_MS = 3000;
/** The query parameter that keeps the export across a reload and that the `export_ready` notice opens. */
export const EXPORT_PARAM = 'export';

export type ExportView =
  | { status: 'idle' }
  | { status: 'pending' }
  | { status: 'ready'; file: Blob }
  | { status: 'failed' };

/**
 * `GET /me/exports/{id}`: `200` is the ZIP itself, `202` the job while it is prepared (or after it
 * failed), `410` an expired link, which leaves nothing to show.
 */
async function readExport(id: string): Promise<ExportView> {
  const { data, response } = await api.GET('/me/exports/{id}', {
    params: { path: { id } },
    parseAs: 'blob',
  });
  if (response.status === 200 && data) return { status: 'ready', file: data };
  if (response.status === 202 && data) {
    const job = JSON.parse(await data.text()) as DataExport;
    return job.status === 'failed' ? { status: 'failed' } : { status: 'pending' };
  }
  return { status: 'idle' };
}

/**
 * The data export of Settings › Privacy (flow 05): one request queues the archive (a pending one
 * answers again), the job is polled until the ZIP comes back, and its id lives in the address so a
 * reload or the `export_ready` notice finds it again.
 */
export function useDataExport() {
  const [params, setParams] = useSearchParams();
  const id = params.get(EXPORT_PARAM);
  const request = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/me/export', { params: { header: { 'Idempotency-Key': newIdempotencyKey() } } }),
      ),
    onSuccess: (job) =>
      setParams(
        (current) => {
          current.set(EXPORT_PARAM, job.id);
          return current;
        },
        { replace: true },
      ),
  });
  const job = useQuery({
    queryKey: ['me', 'export', id],
    queryFn: () => readExport(id ?? ''),
    enabled: id !== null,
    gcTime: 0,
    refetchInterval: (query) => (query.state.data?.status === 'pending' ? EXPORT_POLL_MS : false),
  });
  const view: ExportView = request.isError
    ? { status: 'failed' }
    : request.isPending || (id !== null && job.isPending)
      ? { status: 'pending' }
      : job.isError
        ? { status: 'failed' }
        : (job.data ?? { status: 'idle' });

  const file = view.status === 'ready' ? view.file : null;
  const href = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => (href ? URL.revokeObjectURL(href) : undefined), [href]);

  return {
    view,
    href,
    start: () => request.mutate(),
  };
}
