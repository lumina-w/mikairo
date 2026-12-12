export type ProgressTone = 'primary' | 'success' | 'achieve' | 'muted' | 'gold';

/** Fill by threshold: primary, success once the minimum is met, achieve at the goal. */
export function progressTone(
  value: number,
  min: number | null | undefined,
  goal: number,
): ProgressTone {
  if (goal > 0 && value >= goal) return 'achieve';
  if (min != null && min > 0 && value >= min) return 'success';
  return 'primary';
}
