import { describe, expect, it } from 'vitest';
import { type AppNotification, noticeTarget } from '@/features/notifications/use-notifications';
import { example } from '@/mocks/examples';

const notice = (payload: Record<string, unknown>): AppNotification => ({
  ...example<{ results: AppNotification[] }>('listNotifications').results[0]!,
  type: 'export_ready',
  payload: payload as AppNotification['payload'],
});

describe('export_ready notice (flow 05)', () => {
  it('opens Settings › Privacy on the export it announces', () => {
    expect(noticeTarget(notice({ export_id: 'abc-1', expires_at: '2026-12-25T00:00:00Z' }))).toBe(
      '/settings/privacy?export=abc-1',
    );
  });

  it('opens Settings › Privacy when the payload has no export id', () => {
    expect(noticeTarget(notice({}))).toBe('/settings/privacy');
  });
});

describe('streak_lost notice (flow 18)', () => {
  it('opens the habit', () => {
    const lost = { ...notice({ habit_id: 'h1' }), type: 'streak_lost' as const };
    expect(noticeTarget(lost)).toBe('/habits/h1');
  });
});

describe('review_open notice (flow 25)', () => {
  it('opens the review of the quarter that ended', () => {
    const open = { ...notice({ period_start: '2027-10-01' }), type: 'review_open' as const };
    expect(noticeTarget(open)).toBe('/vision/review/2027/4');
  });
});
