import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { showLocalNotification } from '@/features/notifications/local-notifications';
import { STOPWATCH_NOTIFICATION } from '@/features/stopwatch/open-run';
import { useStopwatchActions } from '@/features/stopwatch/use-stopwatch';
import type { components } from '@/shared/api/schema.gen';
import { todayIn } from '@/shared/lib/dates';

type Habit = components['schemas']['Habit'];

/** Starts a run now on a habit that can take it; its window then shows by itself. */
export function useStartRun(): (habit: Habit) => Promise<void> {
  const { t, i18n } = useTranslation('stopwatch');
  const timeZone = useMe().data?.timezone;
  const { start } = useStopwatchActions();
  return async (habit) => {
    if (!timeZone) return;
    const run = await start(habit, todayIn(timeZone));
    void showLocalNotification(
      habit.title,
      t('notification.body', {
        time: new Intl.DateTimeFormat(i18n.language, {
          hour: 'numeric',
          minute: '2-digit',
        }).format(new Date(run.started_at)),
      }),
      STOPWATCH_NOTIFICATION,
    );
  };
}
