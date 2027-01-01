import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import type { ShopFormat } from '@/features/gamification/shop-format';
import type { FreezeEvent } from '@/features/gamification/use-gamification';
import { db } from '@/shared/offline/db';

export interface FreezeEventWords {
  /** The protected habit, or the freeze itself when it was obtained. */
  title: string;
  /** The detail and the date of the row. */
  line: string;
  /** What happened, such as "Used". */
  result: string;
  /** What it means, in full sentences. */
  why: string;
  /** Where the protected habit opens, while it still exists. */
  href?: string;
}

/** The words of each event of a freeze, with the names of the synced habits. */
export function useFreezeEventWords(format: ShopFormat): (event: FreezeEvent) => FreezeEventWords {
  const { t } = useTranslation('shop');
  const habits = useLiveQuery(
    async () => new Map((await db.habits.toArray()).map((habit) => [habit.id, habit.title])),
    [],
  );

  return (event) => {
    const habit = event.habit ? habits?.get(event.habit) : undefined;
    return {
      title:
        event.event === 'used' ? (habit ?? t('subject.someHabit')) : t('subject.freeze_purchase'),
      line: t(`freezeEvents.line.${event.event}`, {
        day: event.date ? format.day(event.date) : format.instant(event.occurred_at),
      }),
      result: t(`freezeEvents.result.${event.event}`),
      why: t(`freezeEvents.why.${event.event}`),
      ...(habit ? { href: `/habits/${event.habit}` } : {}),
    };
  };
}
