import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/shared/lib/format';
import type { SyncRejection } from '@/shared/offline/db';
import { Button } from '@/shared/ui/atoms/button';

function describe(data: Record<string, unknown> | null, locale: string): string {
  if (!data) return '-';
  if (typeof data.value === 'number') return formatNumber(data.value, locale);
  if (typeof data.negative_status === 'string') return data.negative_status;
  if (typeof data.focused_seconds === 'number')
    return `${Math.round(data.focused_seconds / 60)} min`;
  return '-';
}

export function SyncReport({
  rejections,
  titleOf,
  locale,
  onKeep,
  onDismiss,
}: {
  rejections: SyncRejection[];
  titleOf: (rejection: SyncRejection) => string;
  locale: string;
  onKeep: (rejection: SyncRejection) => Promise<void>;
  onDismiss: (rejection: SyncRejection) => Promise<unknown>;
}) {
  const { t } = useTranslation('settings');
  return (
    <section aria-labelledby="sync-report" className="flex flex-col gap-4">
      <div>
        <h2 id="sync-report" className="text-md font-semibold text-ink">
          {t('sync.title')}
        </h2>
        <p className="text-sm text-ink-2">{t('sync.help')}</p>
      </div>
      {rejections.length === 0 ? <p className="text-sm text-ink-2">{t('sync.empty')}</p> : null}
      <ul className="flex flex-col gap-3">
        {rejections.map((rejection) => (
          <li
            key={rejection.seq}
            className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4"
          >
            <div className="flex items-start gap-3">
              {rejection.status === 'conflict' ? (
                <RefreshCw
                  size={18}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="mt-0.5 text-info-text"
                />
              ) : (
                <AlertTriangle
                  size={18}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="mt-0.5 text-warning-text"
                />
              )}
              <div className="min-w-0 text-sm">
                <p className="font-semibold text-ink">
                  {titleOf(rejection) ||
                    (typeof rejection.local.local_date === 'string'
                      ? rejection.local.local_date
                      : '')}
                </p>
                <p className="text-ink-2">
                  {rejection.status === 'conflict'
                    ? t('sync.conflict')
                    : rejection.code === 'habit_logging_off'
                      ? t('sync.loggingOff')
                      : t('sync.rejected')}
                </p>
                <p className="text-ink">
                  {t('sync.yours', { value: describe(rejection.local, locale) })}
                </p>
                {rejection.server ? (
                  <p className="text-ink-2">
                    {t('sync.theirs', { value: describe(rejection.server, locale) })}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {rejection.status === 'conflict' ? (
                <Button size={40} onClick={() => void onKeep(rejection)}>
                  {t('sync.keepMine')}
                </Button>
              ) : null}
              <Button size={40} variant="ghost" onClick={() => void onDismiss(rejection)}>
                {t('sync.dismiss')}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
