import { useLiveQuery } from 'dexie-react-hooks';
import { useHabit } from '@/features/habits/use-habits';
import { db } from '@/shared/offline/db';

/** A habit by its id; the one of the device covers for the server without a connection. */
export function useKnownHabit(id: string) {
  const habit = useHabit(id);
  const local = useLiveQuery(() => db.habits.get(id), [id]);
  const data = habit.data ?? local;
  return { data, error: data ? null : habit.error, refetch: () => void habit.refetch() };
}
