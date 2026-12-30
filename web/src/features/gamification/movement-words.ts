import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import type { CoinTransaction } from '@/features/gamification/use-gamification';
import { db } from '@/shared/offline/db';

export interface MovementWords {
  /** What moved the coins: the habit, the goal or the purchase. */
  title: string;
  /** What happened, such as "Target met". */
  reason: string;
  /** Why it added or took coins, in full sentences. */
  why: string;
  /** Where the habit or the goal opens, while it still exists. */
  target?: { kind: 'habit' | 'goal'; href: string };
}

/** The words of each movement of coins, with the names of the synced habits and goals. */
export function useMovementWords(): (movement: CoinTransaction) => MovementWords {
  const { t } = useTranslation('shop');
  const names = useLiveQuery(
    async () => ({
      habits: new Map((await db.habits.toArray()).map((habit) => [habit.id, habit.title])),
      goals: new Map((await db.goals.toArray()).map((goal) => [goal.id, goal.title])),
    }),
    [],
  );

  return (movement) => {
    const words = {
      reason: t(`reason.${movement.reason}`),
      why: t(`why.${movement.reason}`),
    };
    if (movement.reason === 'freeze_purchase' || movement.reason === 'goal_lock_repurchase')
      return { ...words, title: t(`subject.${movement.reason}`) };
    if (movement.reason === 'goal_approved' || movement.reason === 'goal_failed') {
      const title = movement.goal ? names?.goals.get(movement.goal) : undefined;
      return title
        ? { ...words, title, target: { kind: 'goal', href: `/goals/${movement.goal}` } }
        : { ...words, title: t('subject.someGoal') };
    }
    const title = movement.habit ? names?.habits.get(movement.habit) : undefined;
    return title
      ? { ...words, title, target: { kind: 'habit', href: `/habits/${movement.habit}` } }
      : { ...words, title: t('subject.someHabit') };
  };
}
