import type { ObjectivePlanCardGroup } from '@mikairo/ui';
import { CircleCheck, CircleX, Hourglass, Lock, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { formatMoney } from '@/features/savings/savings-text';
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

  /** What the savings of an objective ask for in the quarter, and what is wrong with them. */
  const savingsOf = (
    objective: PlanEntry['objective'],
    savings: NonNullable<PlanEntry['savings']>,
  ): { detail: string; alert?: string } => {
    const money = (value: number) => formatMoney(value, objective.currency ?? 'cop', i18n.language);
    const alert =
      savings.state === 'overdue'
        ? t('plan.savingsOverdue')
        : savings.state === 'behind'
          ? t('plan.savingsBehind', { amount: money(Math.abs(savings.balance)) })
          : undefined;
    return {
      detail:
        savings.pending > 0
          ? t('plan.savingsPending', { amount: money(savings.pending) })
          : t(`plan.savingsState.${savings.state}`),
      ...(alert ? { alert } : {}),
    };
  };

  const savingsGroup = ({
    objective,
    savings,
  }: Pick<PlanEntry, 'objective' | 'savings'>): ObjectivePlanCardGroup[] =>
    savings
      ? [
          {
            id: 'savings',
            lines: [
              {
                id: 'savings',
                icon: Wallet,
                label: t('plan.savings'),
                ...savingsOf(objective, savings),
                link: <Link to={`/vision/objectives/${objective.id}`} />,
              },
            ],
          },
        ]
      : [];

  return { headOf, savingsGroup, savingsOf };
}
