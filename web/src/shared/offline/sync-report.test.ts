import { beforeEach, describe, expect, it } from 'vitest';
import { db, wipeLocalData } from '@/shared/offline/db';
import { hasUnreadSyncReport, markSyncReportSeen } from '@/shared/offline/sync-report';

function rejection(createdAt: string) {
  return {
    entity: 'metric_reading' as const,
    id: crypto.randomUUID(),
    status: 'rejected' as const,
    code: 'goal_not_open',
    local: {},
    server: null,
    created_at: createdAt,
  };
}

beforeEach(async () => {
  await wipeLocalData();
});

describe('sync report review (flow 20, decision 6)', () => {
  it('is unread while an entry is newer than the last time it was opened', async () => {
    expect(await hasUnreadSyncReport()).toBe(false);
    await db.sync_rejections.add(rejection('2026-12-20T10:00:00.000Z'));
    expect(await hasUnreadSyncReport()).toBe(true);
    await markSyncReportSeen(new Date('2026-12-20T11:00:00.000Z'));
    expect(await hasUnreadSyncReport()).toBe(false);
    await db.sync_rejections.add(rejection('2026-12-20T12:00:00.000Z'));
    expect(await hasUnreadSyncReport()).toBe(true);
  });
});
