import { fromZonedTime } from 'date-fns-tz';
import type { components } from '@/shared/api/schema.gen';
import {
  addDaysLocal,
  hourIn,
  isoWeekday,
  todayIn,
  weekStartFor,
  type LocalDate,
  type WeekRule,
} from '@/shared/lib/dates';

type User = components['schemas']['User'];

/**
 * The two device alerts. Their on/off state is a synced account preference
 * (`User.notify_focus_phase_end`, `User.notify_reports`, design decision 9,
 * flow 17 decision 7); the alerts themselves are fired locally (no server push in the MVP).
 */
export type AlertPreference = 'notify_focus_phase_end' | 'notify_reports';

/** Report horizons (R11), shortest first. */
export type ReportHorizon = 'week' | 'month' | 'quarter' | 'year';

/** Local hour of the report alert, on the first day of the new period (R11 builds the report at midnight). */
export const REPORT_ALERT_HOUR = 9;

/** An alert is on unless the account turned it off (both default to `true`). */
export function alertEnabled(
  user: Pick<User, AlertPreference> | undefined,
  key: AlertPreference,
): boolean {
  return user?.[key] ?? true;
}

/**
 * The longest horizon whose period closed yesterday, so `day` starts a new
 * week of the user (R12) or a calendar month, quarter or year. Null when `day`
 * starts none.
 */
export function closedHorizon(day: LocalDate, weekRule: WeekRule): ReportHorizon | null {
  const month = Number(day.slice(5, 7));
  const date = Number(day.slice(8, 10));
  if (date === 1 && month === 1) return 'year';
  if (date === 1 && (month - 1) % 3 === 0) return 'quarter';
  if (date === 1) return 'month';
  return weekStartFor(day, weekRule) === day ? 'week' : null;
}

/**
 * The report alert due now: today starts a period, it is 09:00 or later in
 * the account timezone and today's alert was not shown yet (one alert a day,
 * naming the longest horizon that closed). Null otherwise.
 */
export function reportAlertDue(
  now: Date,
  timeZone: string,
  weekRule: WeekRule,
  lastShownDay: LocalDate | undefined,
): { day: LocalDate; horizon: ReportHorizon } | null {
  const today = todayIn(timeZone, now);
  const horizon = closedHorizon(today, weekRule);
  if (!horizon || hourIn(timeZone, now) < REPORT_ALERT_HOUR) return null;
  return lastShownDay === today ? null : { day: today, horizon };
}

/** The next instant a report alert is due: 09:00 local on the next day that starts a period. */
export function nextReportAlert(now: Date, timeZone: string, weekRule: WeekRule): Date {
  const today = todayIn(timeZone, now);
  const at = (date: LocalDate) =>
    fromZonedTime(`${date}T${String(REPORT_ALERT_HOUR).padStart(2, '0')}:00:00`, timeZone);
  // A week starts within seven days, so the loop always returns.
  for (let offset = 0; ; offset += 1) {
    const day = addDaysLocal(today, offset);
    if (closedHorizon(day, weekRule) && at(day).getTime() > now.getTime()) return at(day);
  }
}

export function permissionState(): NotificationPermission | 'unsupported' {
  return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
}

/**
 * Shows a local notification through the service worker registration so it
 * also works from the installed app (no server push in the MVP).
 */
export async function showLocalNotification(
  title: string,
  body: string,
  tag: string,
): Promise<void> {
  if (permissionState() !== 'granted') return;
  const registration =
    'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
  const options: NotificationOptions & { vibrate?: number[] } = {
    body,
    tag,
    icon: '/brands/icon-192.png',
    badge: '/brands/icon-192.png',
    vibrate: [120, 60, 120],
  };
  if (registration) await registration.showNotification(title, options);
  else new Notification(title, options);
}

/** Removes the local notifications of a tag, such as a stopwatch that stopped running. */
export async function closeLocalNotification(tag: string): Promise<void> {
  if (!('serviceWorker' in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration();
  const shown = (await registration?.getNotifications({ tag })) ?? [];
  for (const notification of shown) notification.close();
}

type Reminder = components['schemas']['Reminder'];
type Habit = components['schemas']['Habit'];

export type ReminderRule = Pick<Reminder, 'id' | 'habit' | 'local_time' | 'days' | 'enabled'>;
export type ReminderHabit = Pick<Habit, 'id' | 'title' | 'status' | 'frequency' | 'schedule_days'> &
  Partial<Pick<Habit, 'follows_calendar' | 'calendar_series' | 'calendar_link_broken'>>;

/** Device state: the days with an event of each calendar series, as last read from the calendar. */
export const EVENT_DAYS_KEY = 'calendar:event_days';

export interface EventDays {
  /** First and last local day the device knows; past them it cannot tell. */
  from: LocalDate;
  to: LocalDate;
  series: Record<string, LocalDate[]>;
}

/** The days each series has a block on (R14): all-day and cancelled events are not blocks. */
export function eventDaysOf(
  events: readonly components['schemas']['CalendarEventInstance'][],
  from: LocalDate,
  to: LocalDate,
  timeZone: string,
): EventDays {
  const series: Record<string, LocalDate[]> = {};
  for (const event of events) {
    if (event.is_all_day || event.status === 'cancelled') continue;
    const day = todayIn(timeZone, new Date(event.start_at));
    const days = (series[event.series] ??= []);
    if (!days.includes(day)) days.push(day);
  }
  return { from, to, series };
}

/** Whether the series of a calendar habit has an event on `date`; false when the device cannot tell. */
function hasEvent(habit: ReminderHabit, date: LocalDate, known: EventDays | null): boolean {
  if (!known || !habit.calendar_series || habit.calendar_link_broken) return false;
  if (date < known.from || date > known.to) return false;
  return known.series[habit.calendar_series]?.includes(date) ?? false;
}

/** One reminder occurrence on one local day. */
export interface ReminderSlot {
  /** Stable per day and reminder, so a device shows each occurrence once. */
  key: string;
  habitId: string;
  title: string;
  at: Date;
}

/** Device state: the reminder occurrences this device already showed today. */
export const REMINDERS_SHOWN_KEY = 'alert:reminders_shown';

export interface ShownReminders {
  date: LocalDate;
  keys: string[];
}

/** A reminder fires only within this window after its time; older ones are missed, never shown late (PWA notifications). */
export const REMINDER_GRACE_MS = 10 * 60_000;

/**
 * Reminder occurrences on `date` in the account timezone: enabled reminders
 * of active habits, on the reminder's days (null means every day) and, for a
 * daily habit with schedule days, only on those days. A habit that follows its
 * calendar is reminded only on the days `eventDays` has an event of its series
 * (R14), so never past the days this device knows. Sorted by time.
 */
export function reminderSlotsOn(
  date: LocalDate,
  timeZone: string,
  reminders: readonly ReminderRule[],
  habits: readonly ReminderHabit[],
  eventDays: EventDays | null = null,
): ReminderSlot[] {
  const byId = new Map(habits.map((habit) => [habit.id, habit]));
  const weekday = isoWeekday(date);
  return reminders
    .flatMap((reminder) => {
      const habit = byId.get(reminder.habit);
      if (!reminder.enabled || !habit || habit.status !== 'active') return [];
      if (reminder.days && reminder.days.length > 0 && !reminder.days.includes(weekday)) return [];
      if (habit.follows_calendar && !hasEvent(habit, date, eventDays)) return [];
      if (
        habit.frequency === 'daily' &&
        habit.schedule_days &&
        habit.schedule_days.length > 0 &&
        !habit.schedule_days.includes(weekday)
      )
        return [];
      const time = reminder.local_time.slice(0, 5);
      return [
        {
          key: `${date}:${reminder.id}`,
          habitId: habit.id,
          title: habit.title,
          at: fromZonedTime(`${date}T${time}:00`, timeZone),
        },
      ];
    })
    .sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** Occurrences due now: their time passed less than `REMINDER_GRACE_MS` ago and this device has not shown them. */
export function dueReminders(
  now: Date,
  timeZone: string,
  reminders: readonly ReminderRule[],
  habits: readonly ReminderHabit[],
  shown: ReadonlySet<string>,
  eventDays: EventDays | null = null,
): ReminderSlot[] {
  const today = todayIn(timeZone, now);
  return reminderSlotsOn(today, timeZone, reminders, habits, eventDays).filter((slot) => {
    const elapsed = now.getTime() - slot.at.getTime();
    return elapsed >= 0 && elapsed <= REMINDER_GRACE_MS && !shown.has(slot.key);
  });
}

/**
 * Occurrences of today this device never showed and can no longer show: their time passed more
 * than `REMINDER_GRACE_MS` ago while the app was closed or hidden. Today summarizes them.
 */
export function missedReminders(
  now: Date,
  timeZone: string,
  reminders: readonly ReminderRule[],
  habits: readonly ReminderHabit[],
  shown: ReadonlySet<string>,
  eventDays: EventDays | null = null,
): ReminderSlot[] {
  return reminderSlotsOn(todayIn(timeZone, now), timeZone, reminders, habits, eventDays).filter(
    (slot) => now.getTime() - slot.at.getTime() > REMINDER_GRACE_MS && !shown.has(slot.key),
  );
}

/** Next instant to look for due reminders: the next occurrence today or tomorrow, else in a day. */
export function nextReminderCheck(
  now: Date,
  timeZone: string,
  reminders: readonly ReminderRule[],
  habits: readonly ReminderHabit[],
  eventDays: EventDays | null = null,
): Date {
  const today = todayIn(timeZone, now);
  for (const date of [today, addDaysLocal(today, 1)]) {
    const next = reminderSlotsOn(date, timeZone, reminders, habits, eventDays).find(
      (slot) => slot.at.getTime() > now.getTime(),
    );
    if (next) return next.at;
  }
  return new Date(now.getTime() + 24 * 60 * 60_000);
}
