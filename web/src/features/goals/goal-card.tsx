import { Button, HabitCard } from '@mikairo/ui';
import { Check, Pencil, Target } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useMetricAmount } from '@/features/goals/goal-metric-format';
import { inClosingWindow } from '@/features/goals/goal-periods';
import { isBehind, recordable, standingOf } from '@/features/goals/goal-standing';
import type { Goal } from '@/features/goals/use-goals';
import { useGoalPeriod } from '@/features/goals/use-goal-period';
import { useGoalPlaces } from '@/features/goals/use-goal-places';
import { RestoreGoalButton } from '@/features/goals/restore-goal-button';
import type { LocalDate } from '@/shared/lib/dates';
import { areaColor } from '@/shared/lib/life-areas';

/** A goal of the Goals page, drawn as a habit of Today: where it sits, how far it is and what is left. */
export function GoalCard({
  goal,
  parentTitle,
  note,
  today,
  online,
  headingLevel,
  onOpen,
  onRecord,
  onClose,
  onError,
}: {
  goal: Goal;
  /** The goal it is a step of. */
  parentTitle: string | undefined;
  /** What needs a look, shown when it is a step of no goal. */
  note?: string;
  today: LocalDate;
  online: boolean;
  headingLevel: 3 | 4;
  onOpen: () => void;
  onRecord: () => void;
  /** Goes where the goal is closed. */
  onClose: () => void;
  /** A restore that failed, in words. */
  onError: (message: string) => void;
}) {
  const { t } = useTranslation('goals');
  const placesOf = useGoalPlaces();
  const amountOf = useMetricAmount();
  const period = useGoalPeriod(today);
  const { status, key } = standingOf(goal, today);
  const label = t(`standing.${key}`);
  const due = inClosingWindow(goal, today);
  const running = goal.status === 'active' && goal.period_start <= today && !due;
  const progress = Math.round(goal.progress_pct);
  const expected = Math.round(goal.expected_pct);
  const [metric] = goal.metrics;
  const parts = [
    t('card.progress', { progress }),
    ...(running ? [t('card.expected', { expected })] : []),
    ...(metric && metric.current_value !== null
      ? [
          t('card.metric', {
            metric: metric.title,
            value: amountOf(metric, metric.current_value),
            target: amountOf(metric, metric.target),
          }),
        ]
      : []),
  ];
  let action;
  if (due)
    action = (
      <Button type="button" size="sm" icon={Check} onClick={onClose}>
        {t('card.close')}
      </Button>
    );
  else if (recordable(goal, today).length > 0)
    action = (
      <Button type="button" variant="secondary" size="sm" icon={Pencil} onClick={onRecord}>
        {t('actions.record')}
      </Button>
    );
  else if (goal.status === 'archived')
    action = <RestoreGoalButton goal={goal} online={online} onError={onError} />;
  return (
    <HabitCard
      as="li"
      title={goal.title}
      titleHint={t('card.open')}
      onTitleClick={onOpen}
      headingLevel={headingLevel}
      color={areaColor[goal.area] ?? 'slate'}
      meta={[
        ...placesOf(goal).map((step) => step.label),
        goal.objective ? t('card.for', { objective: goal.objective.title }) : t('card.noObjective'),
      ].join(' · ')}
      kind={{
        icon: Target,
        label: t(`horizonGoal.${goal.horizon}`),
        frequency: period.line(goal),
      }}
      status={status}
      statusLabel={label}
      controlLabel={t('card.status', { goal: goal.title, status: label })}
      {...(isBehind(goal, today) ? { atRiskLabel: t('card.behind') } : {})}
      progress={{
        value: progress,
        max: 100,
        ...(running ? { minimum: expected } : {}),
        parts,
        summary: parts.join(' · '),
        valueText: t('card.progress', { progress }),
      }}
      {...(parentTitle ? { note: t('card.stepOf', { goal: parentTitle }) } : note ? { note } : {})}
      actions={action}
    />
  );
}
