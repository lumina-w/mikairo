import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/shared/offline/db';

/** `sync_state` key of the last time the person opened the sync report. */
export const SYNC_REPORT_SEEN_KEY = 'sync_report_seen_at';

/** True when a conflict or a rejected change was recorded after the report was last opened. */
export async function hasUnreadSyncReport(): Promise<boolean> {
  const seen = (await db.sync_state.get(SYNC_REPORT_SEEN_KEY))?.value;
  const seenAt = typeof seen === 'string' ? seen : '';
  return Boolean(await db.sync_rejections.filter((entry) => entry.created_at > seenAt).first());
}

/** The person opened the report: the header stops asking for a review (flow 20, decision 6). */
export async function markSyncReportSeen(now: Date = new Date()): Promise<void> {
  await db.sync_state.put({ key: SYNC_REPORT_SEEN_KEY, value: now.toISOString() });
}

export function useUnreadSyncReport(): boolean {
  return useLiveQuery(hasUnreadSyncReport, [], false);
}
