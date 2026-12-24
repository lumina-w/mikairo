import { Button, Card, Icon, Stack, Text, toast } from '@mikairo/ui';
import { RefreshCw, TriangleAlert, Undo2 } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/shared/lib/format';
import { db, type SyncRejection } from '@/shared/offline/db';
import { writeLocal } from '@/shared/offline/outbox';

function describe(data: Record<string, unknown> | null, locale: string): string {
  if (!data) return '-';
  if (typeof data.value === 'number') return formatNumber(data.value, locale);
  if (typeof data.negative_status === 'string') return data.negative_status;
  if (typeof data.focused_seconds === 'number')
    return `${Math.round(data.focused_seconds / 60)} min`;
  return '-';
}

/**
 * Sync report (changes that were not applied), composed from the library:
 * conflicts show both versions and "keep mine", which re-queues the local
 * version with a fresh `updated_at` (offline doc: sync report).
 */
export function SettingsSync() {
  const { t, i18n } = useTranslation('settings');
  const headingId = useId();
  const locale = i18n.language;
  const rejections = useLiveQuery(
    () => db.sync_rejections.orderBy('created_at').reverse().toArray(),
    [],
    [],
  );
  const habits = useLiveQuery(() => db.habits.toArray(), [], []);
  const titleOf = (rejection: SyncRejection) =>
    habits.find((h) => h.id === rejection.local.habit)?.title ?? '';

  async function keepMine(rejection: SyncRejection) {
    const updated = { ...rejection.local, updated_at: new Date().toISOString() } as never;
    if (rejection.entity === 'habit_log') await writeLocal('habit_log', 'upsert', updated);
    else await writeLocal('focus_session', 'upsert', updated);
    await db.sync_rejections.delete(rejection.seq ?? -1);
    toast(t('sync.kept'));
  }
  const dismiss = (rejection: SyncRejection) => db.sync_rejections.delete(rejection.seq ?? -1);

  return (
    <Stack as="section" gap={4} aria-labelledby={headingId}>
      <Stack gap={1}>
        <Text as="h2" id={headingId} variant="title">
          {t('sync.title')}
        </Text>
        <Text as="p" variant="bodySm" tone="muted">
          {t('sync.help')}
        </Text>
      </Stack>
      {rejections.length === 0 ? (
        <Text as="p" variant="bodySm" tone="muted">
          {t('sync.empty')}
        </Text>
      ) : null}
      <Stack as="ul" gap={3}>
        {rejections.map((rejection) => (
          <Card key={rejection.seq} as="li">
            <Stack gap={3}>
              <Stack direction="horizontal" gap={3} align="start">
                {rejection.status === 'conflict' ? (
                  <Icon icon={RefreshCw} tone="info" />
                ) : (
                  <Icon icon={TriangleAlert} tone="warning" />
                )}
                <Stack gap={1}>
                  <Text as="p" variant="label">
                    {titleOf(rejection) ||
                      (typeof rejection.local.local_date === 'string'
                        ? rejection.local.local_date
                        : '')}
                  </Text>
                  <Text as="p" variant="bodySm" tone="muted">
                    {rejection.status === 'conflict'
                      ? t('sync.conflict')
                      : rejection.code === 'habit_logging_off'
                        ? t('sync.loggingOff')
                        : t('sync.rejected')}
                  </Text>
                  <Text as="p" variant="bodySm">
                    {t('sync.yours', { value: describe(rejection.local, locale) })}
                  </Text>
                  {rejection.server ? (
                    <Text as="p" variant="bodySm" tone="muted">
                      {t('sync.theirs', { value: describe(rejection.server, locale) })}
                    </Text>
                  ) : null}
                </Stack>
              </Stack>
              <Stack direction="horizontal" gap={2} wrap>
                {rejection.status === 'conflict' ? (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    icon={Undo2}
                    onClick={() => void keepMine(rejection)}
                  >
                    {t('sync.keepMine')}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void dismiss(rejection)}
                >
                  {t('sync.dismiss')}
                </Button>
              </Stack>
            </Stack>
          </Card>
        ))}
      </Stack>
    </Stack>
  );
}
