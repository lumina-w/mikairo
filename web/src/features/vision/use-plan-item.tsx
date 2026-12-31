import { useState } from 'react';
import { GoalSummaryDialog } from '@/features/goals/goal-summary-dialog';
import { HabitSummaryDialog } from '@/features/habits/habit-summary/habit-summary-dialog';
import type { PlanItem } from '@/features/vision/objective-link';

/** The summary of the goal or the habit that was opened, and the way to open one. */
export function usePlanItem() {
  const [opened, setOpened] = useState<PlanItem>();
  const close = () => setOpened(undefined);
  const summary =
    opened?.kind === 'goal' ? (
      <GoalSummaryDialog goalId={opened.id} onClose={close} />
    ) : opened ? (
      <HabitSummaryDialog habitId={opened.id} onClose={close} />
    ) : null;
  return { openItem: setOpened, summary };
}
