import {
  Button,
  type ButtonDisabledProps,
  type ButtonLoadingProps,
  Card,
  Icon,
  ListRow,
  ListSection,
  Stack,
  Text,
  toast,
} from '@mikairo/ui';
import { RefreshCw, TriangleAlert, Undo2 } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { PersistentStorageNotice } from '@/features/pwa/persistent-storage-notice';
import { useOnline } from '@/shared/hooks/use-online';
import { formatInstant } from '@/shared/lib/dates';
import { formatNumber } from '@/shared/lib/format';
import { db, type SyncEntity, type SyncRejection } from '@/shared/offline/db';
import { TICKED, writeLocal } from '@/shared/offline/outbox';
import { runSync } from '@/shared/offline/sync-engine';
import { markSyncReportSeen } from '@/shared/offline/sync-report';
import { useSyncStore } from '@/shared/offline/sync-store';

function describe(data: Record<string, unknown> | null, locale: string): string {
  if (!data) return '-';
  if (typeof data.value === 'number') return formatNumber(data.value, locale);
  if (typeof data.amount === 'number') return formatNumber(data.amount, locale);
  if (typeof data.negative_status === 'string') return data.negative_status;
  if (typeof data.focused_seconds === 'number')
    return `${Math.round(data.focused_seconds / 60)} min`;
  return '-';
}

/** The kinds of the outbox, in the order the pending list shows them. */
const kinds: SyncEntity[] = [
  'habit_log',
  'focus_session',
  'stopwatch_run',
  'session_plan_item',
  'metric_reading',
  'task',
  'routine_mark',
  'savings_movement',
  'objective_reading',
];

/**
 * Settings › Sync (flow 20, decision 6): the pending changes by kind, the last
 * successful sync and "Sync now", then the sync report (changes that were not
 * applied), composed from the library:
 * conflicts show both versions and "keep mine", which re-queues the local
 * version with a fresh `updated_at` (offline doc: sync report).
 */
export function SettingsSync() {
  const { t, i18n } = useTranslation(['settings', 'common']);
  const headingId = useId();
  const statusId = useId();
  const locale = i18n.language;
  const online = useOnline();
  const me = useMe();
  const sync = useSyncStore();
  const timezone = me.data?.timezone ?? 'UTC';
  const pending = useLiveQuery(() => db.outbox.toArray(), [], []);
  const pendingByKind = kinds
    .map((kind) => ({ kind, count: pending.filter((entry) => entry.entity === kind).length }))
    .filter((row) => row.count > 0);
  const offline: ButtonDisabledProps = online
    ? {}
    : { disabled: true, disabledReason: t('common:onlineOnly') };
  const syncing: ButtonLoadingProps =
    sync.state === 'syncing' ? { loading: true, loadingReason: t('sync.syncing') } : {};

  // Opening the report reads it: the header stops asking to review it.
  useEffect(() => {
    void markSyncReportSeen();
  }, []);
  const rejections = useLiveQuery(
    () => db.sync_rejections.orderBy('created_at').reverse().toArray(),
    [],
    [],
  );
  const habits = useLiveQuery(() => db.habits.toArray(), [], []);
  const tasks = useLiveQuery(() => db.tasks.toArray(), [], []);
  const plans = useLiveQuery(() => db.savings_plans.toArray(), [], []);
  const objectives = useLiveQuery(() => db.objectives.toArray(), [], []);
  const titleOf = (rejection: SyncRejection) =>
    rejection.entity === 'task'
      ? (tasks.find((task) => task.id === rejection.id)?.title ?? t('sync.kinds.task'))
      : rejection.entity === 'routine_mark'
        ? t('sync.kinds.routine_mark')
        : rejection.entity === 'savings_movement'
          ? (plans.find((plan) => plan.id === rejection.local.plan)?.name ??
            t('sync.kinds.savings_movement'))
          : rejection.entity === 'objective_reading'
            ? (objectives.find((row) => row.id === rejection.local.objective)?.title ??
              t('sync.kinds.objective_reading'))
            : (habits.find((h) => h.id === rejection.local.habit)?.title ?? '');
  const valueOf = (rejection: SyncRejection) =>
    TICKED.has(rejection.entity)
      ? t(rejection.local.done ? 'sync.tick.done' : 'sync.tick.pending')
      : describe(rejection.local, locale);

  async function keepMine(rejection: SyncRejection) {
    const updated = { ...rejection.local, updated_at: new Date().toISOString() } as never;
    if (rejection.entity === 'habit_log') await writeLocal('habit_log', 'upsert', updated);
    else await writeLocal('focus_session', 'upsert', updated);
    await db.sync_rejections.delete(rejection.seq ?? -1);
    toast(t('sync.kept'));
  }
  const dismiss = (rejection: SyncRejection) => db.sync_rejections.delete(rejection.seq ?? -1);

  return (
    <Stack gap={6}>
      <Stack as="section" gap={4} aria-labelledby={statusId}>
        <Text as="h3" id={statusId} variant="title">
          {t('sync.statusTitle')}
        </Text>
        <PersistentStorageNotice />
        <Text as="p" variant="bodySm" tone="muted">
          {sync.lastSyncedAt
            ? t('common:sync.lastSynced', {
                time: formatInstant(sync.lastSyncedAt, timezone, locale, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                }),
              })
            : t('common:sync.neverSynced')}
        </Text>
        <ListSection headingLevel="h3" title={t('common:sync.pendingTitle')}>
          {pendingByKind.length === 0 ? (
            <ListRow as="li" title={t('common:sync.nothingPending')} />
          ) : (
            pendingByKind.map((row, index) => (
              <ListRow
                as="li"
                key={row.kind}
                divider={index > 0}
                title={t(`sync.kinds.${row.kind}`)}
                value={formatNumber(row.count, locale)}
              />
            ))
          )}
        </ListSection>
        <Stack direction="horizontal">
          <Button icon={RefreshCw} {...offline} {...syncing} onClick={() => void runSync()}>
            {t('sync.syncNow')}
          </Button>
        </Stack>
      </Stack>
      <Stack as="section" gap={4} aria-labelledby={headingId}>
        <Stack gap={1}>
          <Text as="h3" id={headingId} variant="title">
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
                        : rejection.code === 'habit_archived'
                          ? t('sync.loggingOff')
                          : t('sync.rejected')}
                    </Text>
                    <Text as="p" variant="bodySm">
                      {t('sync.yours', { value: valueOf(rejection) })}
                    </Text>
                    {rejection.server ? (
                      <Text as="p" variant="bodySm" tone="muted">
                        {t('sync.theirs', { value: describe(rejection.server, locale) })}
                      </Text>
                    ) : null}
                  </Stack>
                </Stack>
                <Stack direction="horizontal" gap={2} wrap justify="end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void dismiss(rejection)}
                  >
                    {t('sync.dismiss')}
                  </Button>
                  {rejection.status === 'conflict' ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      icon={Undo2}
                      onClick={() => void keepMine(rejection)}
                    >
                      {t('sync.keepMine')}
                    </Button>
                  ) : null}
                </Stack>
              </Stack>
            </Card>
          ))}
        </Stack>
      </Stack>
    </Stack>
  );
}
