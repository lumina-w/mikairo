import type { MenuItem } from '@mikairo/ui';
import {
  CalendarRange,
  Flag,
  Link2,
  ListChecks,
  type LucideIcon,
  Repeat,
  Target,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { quarterCreatable } from '@/features/goals/goal-periods';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { LinkHabitsDialog } from '@/features/vision/checkpoint-dialogs';
import { isOpen } from '@/features/vision/objective-status';
import type { Checkpoint, Objective } from '@/features/vision/use-vision';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';

export type PlanAction = MenuItem & { icon: LucideIcon };

/**
 * The ways to plan a quarter or a month of an objective: its habits, its tasks and its routine, and
 * the goal of the month. Before it opens they wait, disabled with the day they open. Only making a
 * quarter a main objective goes ahead of it (R34). None once it has its goal, or once it ended.
 */
export function useCheckpointPlan(
  objective: Objective,
  today: LocalDate,
  online: boolean,
): { planOf: (checkpoint: Checkpoint) => PlanAction[]; dialog: ReactNode } {
  const { t, i18n } = useTranslation('vision');
  const openForm = useOpenForm();
  const navigate = useNavigate();
  const [linking, setLinking] = useState<Checkpoint>();
  const active = isOpen(objective.status) && `${objective.year}-12-31` >= today;

  const planOf = (checkpoint: Checkpoint): PlanAction[] => {
    if (
      !active ||
      checkpoint.span === 'half_year' ||
      checkpoint.goal ||
      checkpoint.period_end < today ||
      (checkpoint.state !== 'open' && checkpoint.state !== 'locked')
    )
      return [];
    const query = `objective=${objective.id}&checkpoint=${checkpoint.id}`;
    const locked =
      checkpoint.state === 'locked'
        ? t('checkpoint.opensOn', {
            date: formatLocalDate(checkpoint.opens_on, i18n.language, {
              day: 'numeric',
              month: 'long',
            }),
          })
        : undefined;
    const waits = blockedBy(locked ?? (online ? undefined : t('offlineReason')));
    const actions: PlanAction[] = [
      {
        value: 'habit',
        label: t('checkpoint.createHabit'),
        icon: Repeat,
        ...waits,
        onSelect: () => openForm(`/habits/new?${query}`),
      },
      {
        value: 'link',
        label: t('checkpoint.link'),
        icon: Link2,
        ...waits,
        onSelect: () => setLinking(checkpoint),
      },
    ];
    const page = `/vision/objectives/${objective.id}/checkpoints/${checkpoint.id}`;
    // Once it is open its tasks and its routine have their own row in the period.
    if (locked)
      actions.push(
        {
          value: 'tasks',
          label: t('checkpoint.addTasks'),
          icon: ListChecks,
          ...waits,
          onSelect: () => void navigate(page),
        },
        {
          value: 'routine',
          label: t('checkpoint.createRoutine'),
          icon: CalendarRange,
          ...waits,
          onSelect: () => void navigate(`${page}/routine`),
        },
      );
    if (checkpoint.span === 'month')
      actions.push({
        value: 'month-goal',
        label: t('checkpoint.createMonthGoal'),
        icon: Target,
        ...waits,
        onSelect: () =>
          openForm(
            `/goals/new?horizon=monthly&period_start=${checkpoint.period_start}&objective=${objective.id}&month=${checkpoint.id}`,
          ),
      });
    else if (quarterCreatable(checkpoint.period_start, today))
      actions.push({
        value: 'goal',
        label: t('checkpoint.makeGoal'),
        icon: Flag,
        ...blockedBy(online ? undefined : t('offlineReason')),
        onSelect: () => openForm(`/goals/new?horizon=quarterly&${query}`),
      });
    return actions;
  };

  return {
    planOf,
    dialog: linking ? (
      <LinkHabitsDialog checkpoint={linking} onClose={() => setLinking(undefined)} />
    ) : null,
  };
}
