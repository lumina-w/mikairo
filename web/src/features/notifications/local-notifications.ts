import { fromZonedTime } from 'date-fns-tz';
import type { components } from '@/shared/api/schema.gen';
import {
  addDaysLocal,
  hourIn,
  isoWeekday,
  todayIn,
  weekStartFor,
  type LocalDate,
  type WeekStartDay,
} from '@/shared/lib/dates';

type User = components['schemas']['User'];

/**
 * The two device alerts. Their on/off state is a synced account preference
 * (`User.notify_focus_phase_end`, `User.notify_weekly_report`, design
 * decision 9); the alerts themselves are fired locally (no server push in the MVP).
 */
export type AlertPreference = 'notify_focus_phase_end' | 'notify_weekly_report';

/** Local hour of the weekly report alert, on the first day of the new week (R11 builds the report at midnight). */
export const WEEKLY_REPORT_ALERT_HOUR = 9;

/** An alert is on unless the account turned it off (both default to `true`). */
export function alertEnabled(
  user: Pick<User, AlertPreference> | undefined,
  key: AlertPreference,
): boolean {
  return user?.[key] ?? true;
}

/**
 * Week start whose report alert is due now: today is the first day of the
 * user's week (R12), it is 09:00 or later in the account timezone and this
 * week's alert was not shown yet. Null otherwise.
 */
export function weeklyReportAlertDue(
  now: Date,
  timeZone: string,
  weekStartDay: WeekStartDay,
  lastShownWeek: LocalDate | undefined,
): LocalDate | null {
  const today = todayIn(timeZone, now);
  if (weekStartFor(today, weekStartDay) !== today) return null;
  if (hourIn(timeZone, now) < WEEKLY_REPORT_ALERT_HOUR) return null;
  return lastShownWeek === today ? null : today;
}

/** The next instant the weekly report alert is due: 09:00 local on the next first day of the week. */
export function nextWeeklyReportAlert(
  now: Date,
  timeZone: string,
  weekStartDay: WeekStartDay,
): Date {
  const today = todayIn(timeZone, now);
  const start = weekStartFor(today, weekStartDay);
  const at = (date: LocalDate) =>
    fromZonedTime(`${date}T${String(WEEKLY_REPORT_ALERT_HOUR).padStart(2, '0')}:00:00`, timeZone);
  const candidate = at(start);
  return candidate.getTime() > now.getTime() ? candidate : at(addDaysLocal(start, 7));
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

type Reminder = components['schemas']['Reminder'];
type Habit = components['schemas']['Habit'];

export type ReminderRule = Pick<Reminder, 'id' | 'habit' | 'local_time' | 'days' | 'enabled'>;
export type ReminderHabit = Pick<Habit, 'id' | 'title' | 'status' | 'frequency' | 'schedule_days'>;

/** One reminder occurrence on one local day. */
export interface ReminderSlot {
  /** Stable per day and reminder, so a device shows each occurrence once. */
  key: string;
  habitId: string;
  title: string;
  at: Date;
}

/** A reminder fires only within this window after its time; older ones are missed, never shown late (PWA notifications). */
export const REMINDER_GRACE_MS = 10 * 60_000;

/**
 * Reminder occurrences on `date` in the account timezone: enabled reminders
 * of active habits, on the reminder's days (null means every day) and, for a
 * daily habit with schedule days, only on those days. Sorted by time.
 */
export function reminderSlotsOn(
  date: LocalDate,
  timeZone: string,
  reminders: readonly ReminderRule[],
  habits: readonly ReminderHabit[],
): ReminderSlot[] {
  const byId = new Map(habits.map((habit) => [habit.id, habit]));
  const weekday = isoWeekday(date);
  return reminders
    .flatMap((reminder) => {
      const habit = byId.get(reminder.habit);
      if (!reminder.enabled || !habit || habit.status !== 'active') return [];
      if (reminder.days && reminder.days.length > 0 && !reminder.days.includes(weekday)) return [];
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
): ReminderSlot[] {
  return reminderSlotsOn(todayIn(timeZone, now), timeZone, reminders, habits).filter((slot) => {
    const elapsed = now.getTime() - slot.at.getTime();
    return elapsed >= 0 && elapsed <= REMINDER_GRACE_MS && !shown.has(slot.key);
  });
}

/** Next instant to look for due reminders: the next occurrence today or tomorrow, else in a day. */
export function nextReminderCheck(
  now: Date,
  timeZone: string,
  reminders: readonly ReminderRule[],
  habits: readonly ReminderHabit[],
): Date {
  const today = todayIn(timeZone, now);
  for (const date of [today, addDaysLocal(today, 1)]) {
    const next = reminderSlotsOn(date, timeZone, reminders, habits).find(
      (slot) => slot.at.getTime() > now.getTime(),
    );
    if (next) return next.at;
  }
  return new Date(now.getTime() + 24 * 60 * 60_000);
}
