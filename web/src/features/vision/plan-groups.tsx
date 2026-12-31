import type { ObjectivePlanCardGroup, ObjectivePlanCardLine } from '@mikairo/ui';
import {
  CalendarRange,
  CircleCheck,
  CircleX,
  Flag,
  Hourglass,
  ListChecks,
  Lock,
  Wallet,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { formatMoney } from '@/features/savings/savings-text';
import { type PlanItem, PlanItemLink } from '@/features/vision/objective-link';
import type { PlanEntry } from '@/features/vision/plan-summary';
import { useVisionText } from '@/features/vision/vision-format';

type PlanLine = PlanEntry['checkpoints'][number];

const STATES = {
  locked: { icon: Lock, tone: 'neutral' },
  missed: { icon: CircleX, tone: 'warning' },
  open: { icon: Hourglass, tone: 'info' },
  reached: { icon: CircleCheck, tone: 'success' },
} as const;

/** The words and the links of what an objective has in a quarter, for its plan and its review. */
export function usePlanGroups() {
  const { t, i18n } = useTranslation('vision');
  const text = useVisionText();

  /** A checkpoint without its plans: what it expects, what it has or ended with, and its state. */
  const headOf = (
    objective: PlanEntry['objective'],
    checkpoint: PlanLine['checkpoint'],
    state: PlanLine['state'],
  ): ObjectivePlanCardGroup => {
    const { expected_value: expected, final_value: final } = checkpoint;
    const value = final ?? objective.current_value;
    return {
      id: checkpoint.id,
      period: text.checkpointName(checkpoint),
      expected:
        expected === null
          ? (checkpoint.expected_text ?? '')
          : value === null
            ? text.amount(objective, expected)
            : t(final === null ? 'plan.expects' : 'plan.ended', {
                value: text.amount(objective, value),
                expected: text.amount(objective, expected),
              }),
      status: { ...STATES[state], label: t(`checkpoint.state.${state}`) },
      lines: [],
    };
  };

  const checkpointGroup = (
    { objective }: PlanEntry,
    { checkpoint, state, goal, tasks, routine_lists: lists }: PlanLine,
    onOpen: (item: PlanItem) => void,
  ): ObjectivePlanCardGroup => {
    const page = `/vision/objectives/${objective.id}/checkpoints/${checkpoint.id}`;
    const lines: ObjectivePlanCardLine[] = [
      ...(goal
        ? [
            {
              id: 'goal',
              icon: Flag,
              label: goal.title,
              detail: t('plan.goal', { progress: text.percent(goal.progress_pct) }),
              link: <PlanItemLink item={{ kind: 'goal', id: goal.id }} onOpen={onOpen} />,
            },
          ]
        : []),
      ...(tasks.total > 0
        ? [
            {
              id: 'tasks',
              icon: ListChecks,
              label: t('checkpoint.tasks'),
              detail: t('checkpoint.tasksDone', { done: tasks.done, total: tasks.total }),
              ...(tasks.late > 0 ? { alert: t('plan.late', { count: tasks.late }) } : {}),
              link: <Link to={goal ? `/goals/${goal.id}?tab=plan` : page} />,
            },
          ]
        : []),
      ...(lists > 0
        ? [
            {
              id: 'routine',
              icon: CalendarRange,
              label: t('checkpoint.routine'),
              detail: t('checkpoint.routineLists', { count: lists }),
              link: <Link to={goal ? `/goals/${goal.id}?tab=plan` : `${page}/routine`} />,
            },
          ]
        : []),
    ];
    return {
      ...headOf(objective, checkpoint, state),
      lines,
      ...(state === 'open' ? { emptyLabel: t('plan.nothing') } : {}),
    };
  };

  const savingsGroup = ({
    objective,
    savings,
  }: Pick<PlanEntry, 'objective' | 'savings'>): ObjectivePlanCardGroup[] => {
    if (!savings) return [];
    const money = (value: number) => formatMoney(value, objective.currency ?? 'cop', i18n.language);
    const alert =
      savings.state === 'overdue'
        ? t('plan.savingsOverdue')
        : savings.state === 'behind'
          ? t('plan.savingsBehind', { amount: money(Math.abs(savings.balance)) })
          : undefined;
    return [
      {
        id: 'savings',
        lines: [
          {
            id: 'savings',
            icon: Wallet,
            label: t('plan.savings'),
            detail:
              savings.pending > 0
                ? t('plan.savingsPending', { amount: money(savings.pending) })
                : t(`plan.savingsState.${savings.state}`),
            ...(alert ? { alert } : {}),
            link: <Link to={`/vision/objectives/${objective.id}`} />,
          },
        ],
      },
    ];
  };

  return { headOf, checkpointGroup, savingsGroup };
}
