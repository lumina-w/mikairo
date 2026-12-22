import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { env } from '@/app/env/env';
import { api, unwrap } from '@/shared/api/client';
import { newIdempotencyKey } from '@/shared/api/idempotency';
import { isApiError } from '@/shared/api/problem';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';

type DataExport = components['schemas']['DataExport'];

export const EXPORT_POLL_MS = 3000;
/** The query parameter the `export_ready` notice opens; the card reads the newest export itself. */
export const EXPORT_PARAM = 'export';

export type ExportView =
  | { status: 'idle' }
  | { status: 'pending' }
  | { status: 'ready'; sizeBytes: number | null; expiresAt: string | null; href: string }
  | { status: 'failed' }
  | { status: 'expired' };

/** `GET /me/exports/latest`: the newest export as JSON, or none (`404`). */
async function readLatest(): Promise<DataExport | null> {
  try {
    return await unwrap(api.GET('/me/exports/latest'));
  } catch (error) {
    if (isApiError(error) && error.status === 404) return null;
    throw error;
  }
}

/**
 * The archive itself, `GET /me/exports/{id}`: a plain link the browser opens on the person's
 * click, with the session cookie, so nothing is downloaded before that.
 */
export function exportDownloadUrl(id: string): string {
  return `${env.apiBaseUrl}/me/exports/${encodeURIComponent(id)}`;
}

function viewOf(job: DataExport | null | undefined): ExportView {
  if (!job) return { status: 'idle' };
  if (job.status === 'ready')
    return {
      status: 'ready',
      sizeBytes: job.size_bytes,
      expiresAt: job.expires_at,
      href: exportDownloadUrl(job.id),
    };
  return { status: job.status };
}

/**
 * The data export of Settings › Privacy (flow 05): the card shows the newest export from
 * `/me/exports/latest`, polled while it is prepared, so a reload or another device finds it; one
 * request queues a new archive (a pending one answers again).
 */
export function useDataExport() {
  const client = useQueryClient();
  const latest = useQuery({
    queryKey: queryKeys.me.latestExport(),
    queryFn: readLatest,
    refetchInterval: (query) => (query.state.data?.status === 'pending' ? EXPORT_POLL_MS : false),
  });
  const request = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/me/export', { params: { header: { 'Idempotency-Key': newIdempotencyKey() } } }),
      ),
    onSuccess: (job) => client.setQueryData(queryKeys.me.latestExport(), job),
  });

  const view: ExportView = request.isPending
    ? { status: 'pending' }
    : request.isError || latest.isError
      ? { status: 'failed' }
      : viewOf(latest.data);

  return { view, loading: latest.isPending, start: () => request.mutate() };
}
