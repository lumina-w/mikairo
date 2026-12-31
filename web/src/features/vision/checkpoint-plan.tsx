import type { MenuItem } from '@mikairo/ui';
import { Flag, Link2, type LucideIcon, Repeat } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { quarterCreatable } from '@/features/goals/goal-periods';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { LinkHabitsDialog } from '@/features/vision/checkpoint-dialogs';
import { isOpen } from '@/features/vision/objective-status';
import type { Checkpoint, Objective } from '@/features/vision/use-vision';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import type { LocalDate } from '@/shared/lib/dates';

export type PlanAction = MenuItem & { icon: LucideIcon };

/**
 * The ways to plan a quarter of an objective: its habits while it is open, and making it an
 * objective of the quarter ahead of it (R34). None once it has its goal, or once it ended.
 */
export function useCheckpointPlan(
  objective: Objective,
  today: LocalDate,
  online: boolean,
): { planOf: (checkpoint: Checkpoint) => PlanAction[]; dialog: ReactNode } {
  const { t } = useTranslation('vision');
  const openForm = useOpenForm();
  const [linking, setLinking] = useState<Checkpoint>();
  const offline = blockedBy(online ? undefined : t('offlineReason'));
  const active = isOpen(objective.status) && `${objective.year}-12-31` >= today;

  const planOf = (checkpoint: Checkpoint): PlanAction[] => {
    if (
      !active ||
      checkpoint.span !== 'quarter' ||
      checkpoint.goal ||
      checkpoint.period_end < today ||
      (checkpoint.state !== 'open' && checkpoint.state !== 'locked')
    )
      return [];
    const query = `objective=${objective.id}&checkpoint=${checkpoint.id}`;
    const habits: PlanAction[] = [
      {
        value: 'habit',
        label: t('checkpoint.createHabit'),
        icon: Repeat,
        ...offline,
        onSelect: () => openForm(`/habits/new?${query}`),
      },
      {
        value: 'link',
        label: t('checkpoint.link'),
        icon: Link2,
        ...offline,
        onSelect: () => setLinking(checkpoint),
      },
    ];
    const goal: PlanAction = {
      value: 'goal',
      label: t('checkpoint.makeGoal'),
      icon: Flag,
      ...offline,
      onSelect: () => openForm(`/goals/new?horizon=quarterly&${query}`),
    };
    return [
      ...(checkpoint.state === 'open' ? habits : []),
      ...(quarterCreatable(checkpoint.period_start, today) ? [goal] : []),
    ];
  };

  return {
    planOf,
    dialog: linking ? (
      <LinkHabitsDialog checkpoint={linking} onClose={() => setLinking(undefined)} />
    ) : null,
  };
}
