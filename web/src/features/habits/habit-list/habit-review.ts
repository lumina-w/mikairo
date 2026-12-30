import type { HabitEntry } from '@/features/habits/habit-list/habit-links';

/** Why a habit needs the person: its series is gone, what it fed closed, or it can be archived. */
export type ReviewReason = 'brokenLink' | 'goalClosed' | 'checkpointClosed' | 'archiveOffer';

/**
 * What to review of a habit (flow 07), the most urgent first. A closed goal or checkpoint lets the
 * free habits go, so only a calendar habit stays linked to it and needs another one.
 */
export function reviewReasons({ habit, goal, objective }: HabitEntry): ReviewReason[] {
  if (habit.status !== 'active') return [];
  const calendar = habit.link_type === 'calendar';
  const reasons: ReviewReason[] = [];
  if (habit.calendar_link_broken) reasons.push('brokenLink');
  if (calendar && goal && goal.status !== 'active') reasons.push('goalClosed');
  if (calendar && objective?.closed) reasons.push('checkpointClosed');
  if (habit.current_horizon?.archive_offered_at) reasons.push('archiveOffer');
  return reasons;
}
