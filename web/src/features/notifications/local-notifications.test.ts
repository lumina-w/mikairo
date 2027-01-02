import { describe, expect, it } from 'vitest';
import {
  alertEnabled,
  closedHorizon,
  dueReminders,
  eventDaysOf,
  missedReminders,
  nextReminderCheck,
  nextReportAlert,
  reminderSlotsOn,
  reportAlertDue,
  type EventDays,
  type ReminderHabit,
  type ReminderRule,
} from '@/features/notifications/local-notifications';
import type { components } from '@/shared/api/schema.gen';

type CalendarEvent = components['schemas']['CalendarEventInstance'];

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

  describe('of a habit that follows its calendar (R14)', () => {
    const follower: ReminderHabit = {
      id: 'h4',
      title: 'Estudiar',
      status: 'active',
      frequency: 'daily',
      schedule_days: null,
      follows_calendar: true,
      calendar_series: 's1',
      calendar_link_broken: false,
    };
    const rule: ReminderRule = {
      id: 'r5',
      habit: 'h4',
      local_time: '07:00',
      days: null,
      enabled: true,
    };
    const event = (start_at: string, over: Partial<CalendarEvent> = {}): CalendarEvent => ({
      id: start_at,
      series: 's1',
      title: 'Estudio',
      start_at,
      end_at: start_at,
      is_all_day: false,
      status: 'confirmed',
      linked_habits: ['h4'],
      ...over,
    });
    const known = eventDaysOf(
      [
        event('2026-11-16T14:00:00Z'),
        event('2026-11-16T20:00:00Z'),
        // 22:00 of Wednesday in Bogota.
        event('2026-11-19T03:00:00Z'),
        event('2026-11-20T14:00:00Z', { status: 'cancelled' }),
        event('2026-11-21T00:00:00Z', { is_all_day: true }),
        event('2026-11-17T14:00:00Z', { series: 's2' }),
      ],
      '2026-11-16',
      '2026-11-22',
      ZONE,
    );
    const rings = (date: string, habit = follower, days: EventDays | null = known) =>
      reminderSlotsOn(date, ZONE, [rule], [habit], days).length;

    it('keeps the local days with a block of each series, once', () => {
      expect(known.series).toEqual({ s1: ['2026-11-16', '2026-11-18'], s2: ['2026-11-17'] });
    });

    it('rings only on the days with an event of its series', () => {
      expect(rings('2026-11-16')).toBe(1);
      expect(rings('2026-11-17')).toBe(0);
      expect(rings('2026-11-18')).toBe(1);
      expect(rings('2026-11-20')).toBe(0);
    });

    it('stays silent past the days the device knows, before it reads any and unlinked', () => {
      const later = { ...known, series: { s1: ['2026-11-30'] } };
      expect(rings('2026-11-30', follower, later)).toBe(0);
      expect(rings('2026-11-16', follower, null)).toBe(0);
      expect(rings('2026-11-16', { ...follower, calendar_link_broken: true })).toBe(0);
    });

    it('checks next, and calls missed, only the days with an event', () => {
      const monday = new Date('2026-11-16T13:00:00Z');
      const missed = (at: Date) => missedReminders(at, ZONE, [rule], [follower], new Set(), known);
      expect(missed(monday)).toHaveLength(1);
      expect(missed(new Date('2026-11-17T13:00:00Z'))).toEqual([]);
      const next = (at: string) =>
        nextReminderCheck(new Date(at), ZONE, [rule], [follower], known).toISOString();
      // Tuesday has no event; on Tuesday the next one is Wednesday at 07:00.
      expect(next('2026-11-16T13:00:00Z')).toBe('2026-11-17T13:00:00.000Z');
      expect(next('2026-11-17T13:00:00Z')).toBe('2026-11-18T12:00:00.000Z');
    });
  });
});
