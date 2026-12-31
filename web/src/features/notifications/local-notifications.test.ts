import { describe, expect, it } from 'vitest';
import {
  alertEnabled,
  closedHorizon,
  dueReminders,
  missedReminders,
  nextReminderCheck,
  nextReportAlert,
  reminderSlotsOn,
  reportAlertDue,
  type ReminderHabit,
  type ReminderRule,
} from '@/features/notifications/local-notifications';

const ZONE = 'America/Bogota'; // UTC-5, no daylight saving

describe('device alerts (design decision 9)', () => {
  it('reads the account preferences, on by default', () => {
    expect(alertEnabled(undefined, 'notify_reports')).toBe(true);
    expect(
      alertEnabled(
        { notify_focus_phase_end: false, notify_reports: true },
        'notify_focus_phase_end',
      ),
    ).toBe(false);
  });

  it('R11 and R12: the report alert is due from 09:00 on the first day of a period', () => {
    // Monday 16-11-2026 08:59 and 09:00 in Bogota; Monday weeks (week_start_day 0).
    expect(reportAlertDue(new Date('2026-11-16T13:59:00Z'), ZONE, 0, undefined)).toBeNull();
    expect(reportAlertDue(new Date('2026-11-16T14:00:00Z'), ZONE, 0, undefined)).toEqual({
      day: '2026-11-16',
      horizon: 'week',
    });
    // Shown once per day.
    expect(reportAlertDue(new Date('2026-11-16T20:00:00Z'), ZONE, 0, '2026-11-16')).toBeNull();
    // Tuesday 17-11 starts nothing; Tuesday 01-12 starts a month.
    expect(reportAlertDue(new Date('2026-11-17T15:00:00Z'), ZONE, 0, undefined)).toBeNull();
    expect(reportAlertDue(new Date('2027-01-01T15:00:00Z'), ZONE, 0, undefined)?.horizon).toBe(
      'year',
    );
    expect(reportAlertDue(new Date('2026-12-01T15:00:00Z'), ZONE, 0, undefined)?.horizon).toBe(
      'month',
    );
    // Sunday weeks fire on Sunday.
    expect(reportAlertDue(new Date('2026-11-15T14:30:00Z'), ZONE, 6, undefined)?.day).toBe(
      '2026-11-15',
    );
  });

  it('names the longest horizon that closed', () => {
    expect(closedHorizon('2027-01-01', 0)).toBe('year');
    expect(closedHorizon('2026-10-01', 0)).toBe('quarter');
    expect(closedHorizon('2026-11-01', 0)).toBe('month');
    expect(closedHorizon('2026-11-09', 0)).toBe('week');
    expect(closedHorizon('2026-11-10', 0)).toBeNull();
  });

  it('computes the next alert instant in the account timezone', () => {
    expect(nextReportAlert(new Date('2026-11-10T12:00:00Z'), ZONE, 0).toISOString()).toBe(
      '2026-11-16T14:00:00.000Z',
    );
    expect(nextReportAlert(new Date('2026-11-16T13:00:00Z'), ZONE, 0).toISOString()).toBe(
      '2026-11-16T14:00:00.000Z',
    );
    // After Monday 23-11 comes Monday 30-11, before Tuesday 01-12.
    expect(nextReportAlert(new Date('2026-11-23T15:00:00Z'), ZONE, 0).toISOString()).toBe(
      '2026-11-30T14:00:00.000Z',
    );
    expect(nextReportAlert(new Date('2026-11-30T15:00:00Z'), ZONE, 0).toISOString()).toBe(
      '2026-12-01T14:00:00.000Z',
    );
  });
});

describe('habit reminders (MVP item 3)', () => {
  const habits: ReminderHabit[] = [
    { id: 'h1', title: 'Leer', status: 'active', frequency: 'daily', schedule_days: [1, 3, 5] },
    { id: 'h2', title: 'Correr', status: 'active', frequency: 'weekly', schedule_days: null },
    { id: 'h3', title: 'Viejo', status: 'archived', frequency: 'daily', schedule_days: null },
  ];
  const reminders: ReminderRule[] = [
    { id: 'r1', habit: 'h1', local_time: '07:30', days: null, enabled: true },
    { id: 'r2', habit: 'h2', local_time: '18:00', days: [1, 2], enabled: true },
    { id: 'r3', habit: 'h2', local_time: '06:00', days: null, enabled: false },
    { id: 'r4', habit: 'h3', local_time: '08:00', days: null, enabled: true },
  ];

  it('lists the enabled reminders of active habits on their days, in the account timezone', () => {
    // Monday 16-11-2026: Leer (scheduled Mon, Wed, Fri) and Correr (reminder on Mon, Tue).
    const monday = reminderSlotsOn('2026-11-16', ZONE, reminders, habits);
    expect(monday.map((slot) => [slot.title, slot.at.toISOString()])).toEqual([
      ['Leer', '2026-11-16T12:30:00.000Z'],
      ['Correr', '2026-11-16T23:00:00.000Z'],
    ]);
    // Tuesday: Leer is not scheduled; Correr's reminder is.
    expect(reminderSlotsOn('2026-11-17', ZONE, reminders, habits).map((s) => s.title)).toEqual([
      'Correr',
    ]);
    // Thursday: nothing.
    expect(reminderSlotsOn('2026-11-19', ZONE, reminders, habits)).toEqual([]);
  });

  it('fires an occurrence once, within the grace window, never late', () => {
    const at = new Date('2026-11-16T12:31:00Z');
    const due = dueReminders(at, ZONE, reminders, habits, new Set());
    expect(due.map((slot) => slot.key)).toEqual(['2026-11-16:r1']);
    expect(dueReminders(at, ZONE, reminders, habits, new Set(['2026-11-16:r1']))).toEqual([]);
    // Before the time and more than 10 minutes after it: nothing.
    expect(
      dueReminders(new Date('2026-11-16T12:29:00Z'), ZONE, reminders, habits, new Set()),
    ).toEqual([]);
    expect(
      dueReminders(new Date('2026-11-16T12:41:00Z'), ZONE, reminders, habits, new Set()),
    ).toEqual([]);
  });

  it('counts as missed only the occurrences past their grace window that never fired', () => {
    // Monday 08:00 in Bogota: Leer at 07:30 is past its 10 minutes; Correr at 18:00 is still ahead.
    const at = new Date('2026-11-16T13:00:00Z');
    expect(missedReminders(at, ZONE, reminders, habits, new Set()).map((s) => s.key)).toEqual([
      '2026-11-16:r1',
    ]);
    expect(missedReminders(at, ZONE, reminders, habits, new Set(['2026-11-16:r1']))).toEqual([]);
    // Inside the grace window the reminder is due, not missed.
    expect(
      missedReminders(new Date('2026-11-16T12:35:00Z'), ZONE, reminders, habits, new Set()),
    ).toEqual([]);
  });

  it('schedules the next check at the next occurrence, today or tomorrow', () => {
    expect(
      nextReminderCheck(new Date('2026-11-16T13:00:00Z'), ZONE, reminders, habits).toISOString(),
    ).toBe('2026-11-16T23:00:00.000Z');
    // Monday 23:30 local: next is Tuesday's Correr reminder.
    expect(
      nextReminderCheck(new Date('2026-11-17T04:30:00Z'), ZONE, reminders, habits).toISOString(),
    ).toBe('2026-11-17T23:00:00.000Z');
    // No reminders at all: check again in a day.
    expect(
      nextReminderCheck(new Date('2026-11-16T13:00:00Z'), ZONE, [], habits).toISOString(),
    ).toBe('2026-11-17T13:00:00.000Z');
  });
});
