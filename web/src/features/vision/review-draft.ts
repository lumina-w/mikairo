import type { Review, ReviewInput, ReviewItem } from '@/features/vision/use-review';
import { openPeriodsOf } from '@/features/vision/vision-periods';
import type { LocalDate } from '@/shared/lib/dates';

export type Decision = ReviewInput['decision'];
/** How to adjust: what the API does with what is missing, or changing the objective by hand. */
export type How = NonNullable<ReviewInput['missing']> | 'edit';

/** What the person has chosen for the objective on screen, and the view of it that is open. */
export interface ReviewDraft {
  view: 'decide' | 'how' | 'tasks';
  decision: Decision | undefined;
  how: How | undefined;
  /** The first day of the quarter the text goes to. */
  target: string;
  note: string;
  /** The pending tasks to move and the checkpoint that takes them. */
  tasks: string[];
  checkpoint: string;
}

/** What was decided before, or an empty draft. */
export function reviewDraftOf({ decision, later, pending_tasks: tasks }: ReviewItem): ReviewDraft {
  return {
    view: 'decide',
    decision: decision?.decision,
    how: decision?.decision === 'adjust' ? (decision.missing ?? 'edit') : undefined,
    target: '',
    note: decision?.note ?? '',
    tasks: tasks.map(({ id }) => id),
    checkpoint: later[0]?.checkpoint.id ?? '',
  };
}

/** Whether leaving now loses a choice or a note. */
export function isDraftDirty(draft: ReviewDraft, item: ReviewItem): boolean {
  const saved = reviewDraftOf(item);
  return (
    draft.decision !== saved.decision ||
    draft.note.trim() !== saved.note.trim() ||
    (draft.decision === 'adjust' && (draft.how !== saved.how || draft.target !== saved.target))
  );
}

/** What can be decided about an objective: the last quarter leaves nothing to adjust. */
export function decisionsOf({ quarter }: Review, { objective, decision }: ReviewItem): Decision[] {
  const last = quarter === 4;
  return [
    'keep',
    ...(last ? [] : (['adjust'] as const)),
    ...(last || objective.progress_pct >= 100 || decision?.decision === 'achieve'
      ? (['achieve'] as const)
      : []),
    'drop',
  ];
}

/** The later quarters that can take the text of what was not reached. */
export const targetsOf = (review: Review, { objective }: ReviewItem, today: LocalDate) =>
  openPeriodsOf(review.year, objective.deadline, today).filter(
    ({ span, start }) => span === 'quarter' && start > review.period_end,
  );

/** The ways to adjust an objective that fit it. */
export function waysOf(review: Review, item: ReviewItem, today: LocalDate): How[] {
  const measured = item.objective.unit !== null;
  const missedText = item.checkpoints.some(
    ({ checkpoint, result }) =>
      result === 'missed' && checkpoint.span === 'quarter' && checkpoint.expected_text,
  );
  return [
    ...(measured && item.later.length > 0 ? (['catch_up'] as const) : []),
    ...(item.later.some((row) => row.spread_value !== null) ? (['spread'] as const) : []),
    ...(!measured && missedText && targetsOf(review, item, today).length > 0
      ? (['copy_text'] as const)
      : []),
    'edit',
  ];
}
