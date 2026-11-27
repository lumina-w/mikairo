import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { db, type SyncRejection } from '@/shared/offline/db';
import { writeLocal } from '@/shared/offline/outbox';
import { SyncReport } from '@/shared/ui/organisms/sync-report';
import { toast } from '@/shared/ui/organisms/toast-store';

/**
 * Sync report (changes that were not applied), composed from the kit:
 * conflicts show both versions and "keep mine", which re-queues the local
 * version with a fresh `updated_at` (offline doc: sync report).
 */
export function SettingsSync() {
  const { t, i18n } = useTranslation('settings');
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
    toast.success(t('sync.kept'));
  }

  return (
    <SyncReport
      rejections={rejections}
      titleOf={titleOf}
      locale={i18n.language}
      onKeep={keepMine}
      onDismiss={(rejection) => db.sync_rejections.delete(rejection.seq ?? -1)}
    />
  );
}
