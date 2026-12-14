import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { newIdempotencyKey } from '@/shared/api/idempotency';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';

export type ImportJob = components['schemas']['ImportJob'];

/** Client-side checks before upload (R20); the server validation is the real one. */
export const IMPORT_MAX_BYTES = 1024 * 1024;
export function checkCsvFile(file: File): 'tooLarge' | 'notCsv' | null {
  if (file.size > IMPORT_MAX_BYTES) return 'tooLarge';
  const csvType = [
    'text/csv',
    'application/csv',
    'application/vnd.ms-excel',
    'text/plain',
    '',
  ].includes(file.type);
  return file.name.toLowerCase().endsWith('.csv') && csvType ? null : 'notCsv';
}

export async function downloadTemplate(): Promise<void> {
  const { data, response } = await api.GET('/imports/habits/template', { parseAs: 'blob' });
  if (!response.ok || !data) throw new Error('template');
  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'habits-template.csv';
  link.click();
  URL.revokeObjectURL(url);
}

export function useUploadImport() {
  return useMutation({
    mutationFn: (file: File) =>
      unwrap(
        api.POST('/imports/habits', {
          params: { header: { 'Idempotency-Key': newIdempotencyKey() } },
          body: { file } as unknown as { file: string },
          bodySerializer: (body) => {
            const form = new FormData();
            form.append('file', (body as unknown as { file: File }).file);
            return form;
          },
        }),
      ),
  });
}

export function useConfirmImport() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, mode }: { id: string; mode: 'all' | 'valid_only' }) =>
      unwrap(
        api.POST('/imports/{id}/confirm', {
          params: { path: { id }, header: { 'Idempotency-Key': newIdempotencyKey() } },
          body: { mode },
        }),
      ),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.habits.all }),
        client.invalidateQueries({ queryKey: queryKeys.categories.all }),
        client.invalidateQueries({ queryKey: queryKeys.views.all }),
      ]);
    },
  });
}
