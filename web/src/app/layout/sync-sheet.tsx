import {
  Banner,
  Button,
  type ButtonDisabledProps,
  type ButtonLoadingProps,
  Dialog,
  Link,
  ListRow,
  ListSection,
  Stack,
  Text,
} from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { CloudOff, RefreshCw, RotateCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { useOnline } from '@/shared/hooks/use-online';
import { formatInstant } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';
import { runSync } from '@/shared/offline/sync-engine';
import { markSyncReportSeen } from '@/shared/offline/sync-report';
import { useSyncStore } from '@/shared/offline/sync-store';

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

  const offline: ButtonDisabledProps = online
    ? {}
    : { disabled: true, disabledReason: t('onlineOnly') };
  const syncing: ButtonLoadingProps =
    sync.state === 'syncing' ? { loading: true, loadingReason: t('sync.syncing') } : {};

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('sync.sheetTitle')}
      closeLabel={t('actions.close')}
    >
      <Stack gap={4}>
        {!online ? (
          <Banner tone="warning" title={t('sync.offline')} action={null}>
            {t('sync.offlineBanner')}
          </Banner>
        ) : null}
        {sync.state === 'error' ? (
          <Banner
            tone="error"
            title={t('sync.error')}
            action={
              <Button variant="secondary" size="sm" icon={RotateCw} onClick={() => void runSync()}>
                {t('sync.retry')}
              </Button>
            }
          >
            {t('sync.errorBanner', { count: sync.pendingCount })}
          </Banner>
        ) : null}
        <Text variant="bodySm" tone="muted">
          {sync.lastSyncedAt
            ? t('sync.lastSynced', {
                time: formatInstant(sync.lastSyncedAt, timezone, i18n.language, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                }),
              })
            : t('sync.neverSynced')}
        </Text>
        <ListSection title={t('sync.pendingTitle')}>
          {entries.length === 0 ? (
            <ListRow as="li" title={t('sync.nothingPending')} />
          ) : (
            entries.map((entry, index) => (
              <ListRow
                as="li"
                key={entry.seq}
                divider={index > 0}
                icon={CloudOff}
                title={titleOf(entry.data.habit) || t('sync.pendingBadge')}
                description={formatInstant(entry.created_at, timezone, i18n.language, {
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              />
            ))
          )}
        </ListSection>
        {sync.rejectedCount > 0 ? (
          <Link asChild variant="standalone">
            <RouterLink
              to="/settings/sync"
              onClick={() => {
                void markSyncReportSeen();
                onClose();
              }}
            >
              {t('sync.openReport')}
            </RouterLink>
          </Link>
        ) : null}
        <Button icon={RefreshCw} {...offline} {...syncing} onClick={() => void runSync()}>
          {t('sync.retry')}
        </Button>
      </Stack>
    </Dialog>
  );
}
