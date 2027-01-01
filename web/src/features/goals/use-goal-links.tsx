import { type ReactElement, useState } from 'react';
import { GoalSummaryDialog } from '@/features/goals/goal-summary-dialog';
import { HabitSummaryDialog } from '@/features/habits/habit-summary/habit-summary-dialog';
import {
  ObjectiveLink,
  type OpenedObjective,
  PlanItemLink,
} from '@/features/vision/objective-link';
import { ObjectiveSummaryDialog } from '@/features/vision/objective-summary-dialog';

type Opened =
  | { kind: 'goal'; id: string; record: boolean }
  | { kind: 'habit'; id: string }
  | { kind: 'objective'; objective: OpenedObjective };

export interface GoalLinks {
  goalLink: (id: string) => ReactElement;
  habitLink: (id: string) => ReactElement;
  objectiveLink: (objective: OpenedObjective) => ReactElement;
  openGoal: (id: string, record?: boolean) => void;
}

/**
 * The links of the page of a goal to other goals, habits and objectives: each opens its summary
 * over the page, and `summary` is the one that is open.
 */
export function useGoalLinks(): GoalLinks & { summary: ReactElement | null } {
  const [opened, setOpened] = useState<Opened>();
  const close = () => setOpened(undefined);
  const openGoal = (id: string, record = false) => setOpened({ kind: 'goal', id, record });
  let summary = null;
  if (opened?.kind === 'goal')
    summary = <GoalSummaryDialog goalId={opened.id} record={opened.record} onClose={close} />;
  else if (opened?.kind === 'habit')
    summary = <HabitSummaryDialog habitId={opened.id} onClose={close} />;
  else if (opened)
    summary = (
      <ObjectiveSummaryDialog
        objectiveId={opened.objective.id}
        title={opened.objective.title}
        onClose={close}
      />
    );
  return {
    goalLink: (id) => <PlanItemLink item={{ kind: 'goal', id }} onOpen={() => openGoal(id)} />,
    habitLink: (id) => (
      <PlanItemLink item={{ kind: 'habit', id }} onOpen={() => setOpened({ kind: 'habit', id })} />
    ),
    objectiveLink: (objective) => (
      <ObjectiveLink
        objective={objective}
        onOpen={(chosen) => setOpened({ kind: 'objective', objective: chosen })}
      />
    ),
    openGoal,
    summary,
  };
}
