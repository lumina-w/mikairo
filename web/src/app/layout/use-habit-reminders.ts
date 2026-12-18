import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import {
  dueReminders,
  nextReminderCheck,
  permissionState,
  showLocalNotification,
  type ReminderHabit,
  type ReminderRule,
} from '@/features/notifications/local-notifications';
import { todayIn } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/** Device state: the reminder occurrences this device already showed today. */
const SHOWN_KEY = 'alert:reminders_shown';
/** setTimeout keeps at most about 24.8 days. */
const MAX_DELAY_MS = 2 ** 31 - 1;

interface Shown {
  date: string;
  keys: string[];
}

/**
 * Habit reminders (MVP item 3): local notifications at the reminder times in
 * the account timezone, from the reminders and habits pulled into Dexie. They
 * fire while the app or its service worker is alive; an occurrence older than
 * the grace window is missed rather than shown late (no server push in the MVP).
 */
export function useHabitReminders(): void {
  const me = useMe();
  const { t } = useTranslation('common');
  const timeZone = me.data?.timezone;
  const reminders = useLiveQuery(() => db.reminders.toArray(), []);
  const habits = useLiveQuery(() => db.habits.toArray(), []);

  useEffect(() => {
    if (!timeZone || !reminders || !habits) return;
    const rules: ReminderRule[] = reminders;
    const owners: ReminderHabit[] = habits;
    let timer: number | undefined;
    let cancelled = false;

    const check = async () => {
      if (permissionState() !== 'granted') return;
      const now = new Date();
      const today = todayIn(timeZone, now);
      const stored = (await db.ui_state.get(SHOWN_KEY))?.value as Shown | undefined;
      const shown = new Set(stored?.date === today ? stored.keys : []);
      const due = dueReminders(now, timeZone, rules, owners, shown);
      if (due.length === 0 || cancelled) return;
      for (const slot of due) shown.add(slot.key);
      await db.ui_state.put({ key: SHOWN_KEY, value: { date: today, keys: [...shown] } });
      for (const slot of due)
        await showLocalNotification(
          slot.title,
          t('alerts.reminderBody'),
          `kairo-reminder-${slot.key}`,
        );
    };
    const schedule = () => {
      if (cancelled) return;
      window.clearTimeout(timer);
      const delay = nextReminderCheck(new Date(), timeZone, rules, owners).getTime() - Date.now();
      timer = window.setTimeout(
        () => {
          void check().then(schedule);
        },
        Math.min(Math.max(delay, 0), MAX_DELAY_MS),
      );
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check().then(schedule);
    };

    void check().then(schedule);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [timeZone, reminders, habits, t]);
}
