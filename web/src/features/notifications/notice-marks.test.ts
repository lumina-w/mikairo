import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flushMarks, mark, pendingMarks } from '@/features/notifications/notice-marks';
import type { AppNotification } from '@/features/notifications/use-notifications';
import { example } from '@/mocks/examples';
import { mockSession } from '@/mocks/state';
import { db } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';

const server = setupMockServer();

const notice = {
  ...example<{ results: AppNotification[] }>('listNotifications').results[0]!,
  id: 'n1',
  read_at: null,
};

beforeEach(async () => {
  mockSession.signedIn = true;
  await db.notifications.put(notice);
});

afterEach(async () => {
  await Promise.all([db.notifications.clear(), db.ui_state.clear()]);
});

describe('read marks made offline (flow 20, decision 5)', () => {
  it('marks on the device at once and keeps the mark until it is sent', async () => {
    await mark('notice', 'n1', false);
    expect((await db.notifications.get('n1'))?.read_at).not.toBeNull();
    expect(await pendingMarks('notice')).toEqual(['n1']);

    let sent = 0;
    server.use(
      http.post('*/notifications/:id/read', () => {
        sent += 1;
        return HttpResponse.json({ ...notice, read_at: '2026-12-23T10:00:00Z' });
      }),
    );
    await flushMarks();
    expect(sent).toBe(1);
    expect(await pendingMarks('notice')).toEqual([]);
  });

  it('drops a mark the server answers as gone and keeps one that failed for the network', async () => {
    await mark('notice', 'n1', false);
    await mark('milestone', 'm1', false);
    server.use(
      http.post('*/notifications/:id/read', () =>
        HttpResponse.json({ status: 404, code: 'not_found', title: 'Not found' }, { status: 404 }),
      ),
      http.post('*/milestones/:id/seen', () => HttpResponse.error()),
    );
    await flushMarks();
    expect(await pendingMarks('notice')).toEqual([]);
    expect(await pendingMarks('milestone')).toEqual(['m1']);
  });
});
