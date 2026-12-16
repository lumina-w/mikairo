import { describe, expect, it } from 'vitest';
import {
  alertEnabled,
  dueReminders,
  nextReminderCheck,
  nextWeeklyReportAlert,
  reminderSlotsOn,
  weeklyReportAlertDue,
  type ReminderHabit,
  type ReminderRule,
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
