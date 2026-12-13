import { useTranslation } from 'react-i18next';
import type { components } from '@/shared/api/schema.gen';
import { StatusPill } from '@/shared/ui/atoms/status-pill';

export function ImportPreviewTable({ job }: { job: components['schemas']['ImportJob'] }) {
  const { t } = useTranslation('settings');
  const errorsByRow = new Map(job.errors.map((error) => [error.row, error]));
  return (
    <div className="relative overflow-x-auto rounded-card border border-border">
      <table className="w-full text-left text-sm">
        <thead className="bg-sunken text-xs text-ink-2">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">
              {t('import.colRow')}
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              {t('import.colHabit')}
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              {t('import.colType')}
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              {t('import.colStatus')}
            </th>
          </tr>
        </thead>
        <tbody>
          {job.preview.map((row) => {
            const error = errorsByRow.get(row.row);
            return (
              <tr key={row.row} className="border-t border-border align-top">
                <td className="px-3 py-2 text-ink-2 tabular-nums">{row.row}</td>
                <th scope="row" className="px-3 py-2 font-medium text-ink">
                  {row.title ?? '-'}
                  {error ? (
                    <p className="mt-1 text-xs font-normal text-danger-text">{error.message}</p>
                  ) : null}
                </th>
                <td className="px-3 py-2 text-ink-2">
                  {row.kind === 'negative' ? t('import.negative') : t('import.positive')}
                </td>
                <td className="px-3 py-2">
                  {row.valid ? (
                    <StatusPill kind="min-met" label={t('import.ready')} />
                  ) : (
                    <StatusPill kind="missed" label={t('import.error')} />
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
