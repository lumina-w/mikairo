import { AppLink } from '@/shared/ui/molecules/app-link';
import { SupportingText } from '@/shared/ui/atoms/supporting-text';
import { Stack } from '@/shared/ui/atoms/stack';
import { useLiveQuery } from 'dexie-react-hooks';
import { CloudOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { useOnline } from '@/shared/hooks/use-online';
import { formatInstant } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';
import { runSync } from '@/shared/offline/sync-engine';
import { useSyncStore } from '@/shared/offline/sync-store';
import { Button } from '@/shared/ui/atoms/button';
import { Banner } from '@/shared/ui/molecules/banner';
import { ListRow, ListSection } from '@/shared/ui/molecules/list-row';
import { Dialog } from '@/shared/ui/organisms/dialog';

/** Sync sheet (artboard 16a): pending items, last sync, retry and the link to changes that were not applied. */
export function SyncSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, i18n } = useTranslation('common');
  const online = useOnline();
  const me = useMe();
  const sync = useSyncStore();
  const entries = useLiveQuery(() => db.outbox.orderBy('seq').limit(50).toArray(), [], []);
  const habits = useLiveQuery(() => db.habits.toArray(), [], []);
  const titleOf = (habitId: unknown) => habits.find((h) => h.id === habitId)?.title ?? '';
  const timezone = me.data?.timezone ?? 'UTC';

  return (
    <Dialog open={open} onClose={onClose} title={t('sync.sheetTitle')}>
      <Stack gap="4">
        {!online ? <Banner variant="offline">{t('sync.offlineBanner')}</Banner> : null}
        {sync.state === 'error' ? (
          <Banner
            variant="error"
            action={{ label: t('sync.retry'), onClick: () => void runSync() }}
          >
            {t('sync.errorBanner', { count: sync.pendingCount })}
          </Banner>
        ) : null}
        <SupportingText size="sm">
          {sync.lastSyncedAt
            ? t('sync.lastSynced', {
                time: formatInstant(sync.lastSyncedAt, timezone, i18n.language, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                }),
              })
            : t('sync.neverSynced')}
        </SupportingText>
        <ListSection title={t('sync.pendingTitle')}>
          {entries.length === 0 ? (
            <ListRow title={t('sync.nothingPending')} />
          ) : (
            entries.map((entry) => (
              <ListRow
                key={entry.seq}
                icon={<CloudOff size={18} strokeWidth={1.75} aria-hidden="true" />}
                title={titleOf(entry.data.habit) || t('sync.pendingBadge')}
                subtitle={formatInstant(entry.created_at, timezone, i18n.language, {
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              />
            ))
          )}
        </ListSection>
        {sync.rejectedCount > 0 ? (
          <AppLink to="/settings/sync" onClick={onClose} variant="action">
            {t('sync.openReport')}
          </AppLink>
        ) : null}
        <Button
          disabled={!online}
          loading={sync.state === 'syncing'}
          onClick={() => void runSync()}
        >
          {t('sync.retry')}
        </Button>
      </Stack>
    </Dialog>
  );
}
