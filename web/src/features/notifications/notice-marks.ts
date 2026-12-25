import { api, unwrap } from '@/shared/api/client';
import { isApiError } from '@/shared/api/problem';
import { db } from '@/shared/offline/db';

/** `ui_state` keys of the marks made offline, sent on reconnect (flow 20, decision 5). */
const PENDING = { notice: 'pending.noticeRead', milestone: 'pending.milestoneSeen' } as const;
type Kind = keyof typeof PENDING;

export async function pendingMarks(kind: Kind): Promise<string[]> {
  const value = (await db.ui_state.get(PENDING[kind]))?.value;
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
}

async function setPending(kind: Kind, ids: string[]): Promise<void> {
  await db.ui_state.put({ key: PENDING[kind], value: [...new Set(ids)] });
}

const send: Record<Kind, (id: string) => Promise<unknown>> = {
  notice: (id) => unwrap(api.POST('/notifications/{id}/read', { params: { path: { id } } })),
  milestone: (id) => unwrap(api.POST('/milestones/{id}/seen', { params: { path: { id } } })),
};

/**
 * Marks a notice read or a milestone seen on the device at once and sends it;
 * when the request fails (offline) the mark waits in `ui_state` for `flushMarks`.
 */
export async function mark(kind: Kind, id: string, online: boolean): Promise<void> {
  const now = new Date().toISOString();
  if (kind === 'notice') await db.notifications.update(id, { read_at: now });
  else await db.milestones.update(id, { seen_at: now });
  if (online) {
    try {
      await send[kind](id);
      return;
    } catch {
      // Kept below and retried on reconnect.
    }
  }
  await setPending(kind, [...(await pendingMarks(kind)), id]);
}

/** Sends the marks stored offline; a mark the server refuses as gone (404) is dropped. */
export async function flushMarks(): Promise<void> {
  for (const kind of Object.keys(PENDING) as Kind[]) {
    const left: string[] = [];
    for (const id of await pendingMarks(kind)) {
      try {
        await send[kind](id);
      } catch (error) {
        if (!(isApiError(error) && error.status === 404)) left.push(id);
      }
    }
    await setPending(kind, left);
  }
}
