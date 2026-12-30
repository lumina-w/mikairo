import type { TFunction } from 'i18next';
import type { components } from '@/shared/api/schema.gen';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';

type Habit = components['schemas']['Habit'];

/** Why a habit takes no time today, in words; nothing when it does (flow 09, decision 2). */
export function startBlock(
  habit: Pick<Habit, 'repeatable' | 'start_date'>,
  { today, logged }: { today: LocalDate | undefined; logged: boolean },
  t: TFunction<['stopwatch', 'today', 'onboarding']>,
  locale: string,
): string | undefined {
  if (today && habit.start_date > today)
    return t('stopwatch:panel.notStarted', {
      date: formatLocalDate(habit.start_date, locale, { day: 'numeric', month: 'long' }),
    });
  return logged && !habit.repeatable ? t('stopwatch:panel.loggedToday') : undefined;
}
