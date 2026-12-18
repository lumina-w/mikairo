import type { components } from '@/shared/api/schema.gen';

type Habit = components['schemas']['Habit'];

/** Presentation fields of a habit that `GET /today` does not carry; Today reads them from the synced habit rows. */
export type HabitPresentation = Pick<Habit, 'checkin_labels' | 'quick_adds'>;

/**
 * Name of a check-in (`checkin_index = index + 1`): its `checkin_labels`
 * entry, or its number when the label is missing (extra labels are ignored).
 */
export function checkinLabel(labels: string[] | null | undefined, index: number): string {
  return labels?.[index]?.trim() || String(index + 1);
}

/** Quick add values of a positive habit, smallest first; none for a habit to quit. */
export function quickAddsOf(
  kind: Habit['kind'],
  quickAdds: number[] | null | undefined,
): number[] | undefined {
  if (kind !== 'positive' || !quickAdds?.length) return undefined;
  return [...quickAdds].sort((a, b) => a - b);
}

/**
 * Today lists active habits only: an archived habit never appears there,
 * whatever its `keep_logging` value (R8).
 */
export function showsInToday(habit: Pick<Habit, 'status'>): boolean {
  return habit.status === 'active';
}
