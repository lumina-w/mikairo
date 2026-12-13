import { describe, expect, it } from 'vitest';
import {
  alertEnabled,
  nextWeeklyReportAlert,
  weeklyReportAlertDue,
} from '@/features/notifications/local-notifications';

const ZONE = 'America/Bogota'; // UTC-5, no daylight saving

describe('device alerts (design decision 9)', () => {
  it('reads the account preferences, on by default', () => {
    expect(alertEnabled(undefined, 'notify_weekly_report')).toBe(true);
    expect(
      alertEnabled(
        { notify_focus_phase_end: false, notify_weekly_report: true },
        'notify_focus_phase_end',
      ),
    ).toBe(false);
  });

  it('R11 and R12: the weekly report alert is due from 09:00 on the first day of the week', () => {
    // Monday 16-11-2026 08:59 and 09:00 in Bogota; Monday weeks (week_start_day 0).
    expect(weeklyReportAlertDue(new Date('2026-11-16T13:59:00Z'), ZONE, 0, undefined)).toBeNull();
    expect(weeklyReportAlertDue(new Date('2026-11-16T14:00:00Z'), ZONE, 0, undefined)).toBe(
      '2026-11-16',
    );
    // Shown once per week.
    expect(
      weeklyReportAlertDue(new Date('2026-11-16T20:00:00Z'), ZONE, 0, '2026-11-16'),
    ).toBeNull();
    // Tuesday is not the first day.
    expect(weeklyReportAlertDue(new Date('2026-11-17T15:00:00Z'), ZONE, 0, undefined)).toBeNull();
    // The label and the alert follow the week start: Sunday weeks fire on Sunday.
    expect(weeklyReportAlertDue(new Date('2026-11-15T14:30:00Z'), ZONE, 6, undefined)).toBe(
      '2026-11-15',
    );
  });

  it('computes the next alert instant in the account timezone', () => {
    expect(nextWeeklyReportAlert(new Date('2026-11-10T12:00:00Z'), ZONE, 0).toISOString()).toBe(
      '2026-11-16T14:00:00.000Z',
    );
    expect(nextWeeklyReportAlert(new Date('2026-11-16T13:00:00Z'), ZONE, 0).toISOString()).toBe(
      '2026-11-16T14:00:00.000Z',
    );
    expect(nextWeeklyReportAlert(new Date('2026-11-16T15:00:00Z'), ZONE, 0).toISOString()).toBe(
      '2026-11-23T14:00:00.000Z',
    );
  });
});
