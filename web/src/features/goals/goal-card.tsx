import { Button, HabitCard, HabitLogRow } from '@mikairo/ui';
import {
  AlarmClock,
  CalendarClock,
  Check,
  Hourglass,
  Pencil,
  Target,
  Telescope,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { GoalMeasureInfo } from '@/features/goals/goal-measure-info';
import { useMetricAmount } from '@/features/goals/goal-metric-format';
import { inClosingWindow } from '@/features/goals/goal-periods';
import { isBehind, recordable, standingOf } from '@/features/goals/goal-standing';
import type { Goal } from '@/features/goals/use-goals';
import { useGoalPeriod } from '@/features/goals/use-goal-period';
import { useGoalQuarter } from '@/features/goals/use-goal-quarter';
import { useGoalPlaces } from '@/features/goals/use-goal-places';
import { RestoreGoalButton } from '@/features/goals/restore-goal-button';
import type { LocalDate } from '@/shared/lib/dates';
import { areaColor } from '@/shared/lib/life-areas';

const momentIcon = {
  starts: CalendarClock,
  left: Hourglass,
  today: Hourglass,
  closes: AlarmClock,
} as const;

/** How the goals look: every part of each one, or a line per goal. */
export type GoalLook = 'cards' | 'list';

/**
 * A goal of the Goals page, drawn as a habit of Today: on a card, where it sits, how far it is and
 * what is left; on a line of a list, all but its bar and its place.
 */
export function GoalCard({
  goal,
  parentTitle,
  note,
  today,
  online,
  headingLevel,
  look = 'cards',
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
  look?: GoalLook;
  onOpen: () => void;
  onRecord: () => void;
  /** Goes where the goal is closed. */
  onClose: () => void;
  /** A restore that failed, in words. */
  onError: (message: string) => void;
}) {
  const { t } = useTranslation('goals');
  const placesOf = useGoalPlaces();
  const quarterOf = useGoalQuarter();
  const amountOf = useMetricAmount();
  const period = useGoalPeriod(today);
  const moment = period.moment(goal);
  const { status, key } = standingOf(goal, today);
  const label = t(`standing.${key}`);
  const due = inClosingWindow(goal, today);
  const running = goal.status === 'active' && goal.period_start <= today && !due;
  const progress = Math.round(goal.progress_pct);
  const expected = Math.round(goal.expected_pct);
  const [metric] = goal.metrics;
  // One place per part, empty when it is missing: each one is a column of the list.
  const places = [
    t('card.progress', { progress }),
    running ? t('card.expected', { expected }) : '',
    metric && metric.current_value !== null
      ? t('card.metric', {
          metric: metric.title,
          value: amountOf(metric, metric.current_value),
          target: amountOf(metric, metric.target),
        })
      : '',
  ];
  const parts = places.filter(Boolean);
  const summary = parts.join(' · ');
  const list = look === 'list';
  /** In the list a button fills its column with a short text, and its name says the rest. */
  const inList = (name: string) =>
    list
      ? { fullWidth: true, 'aria-label': t('card.actionOf', { action: name, goal: goal.title }) }
      : {};
  let action;
  if (due)
    action = (
      <Button type="button" size="sm" icon={Check} onClick={onClose} {...inList(t('card.close'))}>
        {t(list ? 'card.closeShort' : 'card.close')}
      </Button>
    );
  else if (recordable(goal, today).length > 0)
    action = (
      <Button
        type="button"
        variant="secondary"
        size="sm"
        icon={Pencil}
        onClick={onRecord}
        {...inList(t('actions.record'))}
      >
        {t(list ? 'card.recordShort' : 'actions.record')}
      </Button>
    );
  else if (goal.status === 'archived')
    action = <RestoreGoalButton goal={goal} online={online} fullWidth={list} onError={onError} />;
  const inQuarter = quarterOf(goal);
  // The line of what it is for already names the quarterly objective above it.
  const stepOf = inQuarter?.goal && inQuarter.goal === goal.parent ? undefined : parentTitle;
  const shared = {
    as: 'li' as const,
    title: goal.title,
    titleHint: t('card.open'),
    onTitleClick: onOpen,
    color: areaColor[goal.area] ?? 'slate',
    kind: {
      icon: Target,
      label: t(`horizonGoal.${goal.horizon}`),
      frequency: period.name(goal),
      ...(moment
        ? { due: { icon: momentIcon[moment.kind], label: moment.label, tone: moment.tone } }
        : {}),
      info: {
        label: t('card.measure', { goal: goal.title }),
        content: <GoalMeasureInfo goal={goal} today={today} />,
      },
    },
    objective: inQuarter
      ? {
          icon: Telescope,
          label: t('card.forQuarter', { objective: inQuarter.title, quarter: inQuarter.quarter }),
        }
      : goal.objective
        ? { icon: Telescope, label: t('card.for', { objective: goal.objective.title }) }
        : { label: t('card.noObjective'), muted: true },
    status,
    statusLabel: label,
    ...(isBehind(goal, today) ? { atRiskLabel: t('card.behind') } : {}),
    actions: action,
  };
  if (list)
    return <HabitLogRow {...shared} columns="goal" divider progress={{ summary, parts: places }} />;
  return (
    <HabitCard
      {...shared}
      headingLevel={headingLevel}
      meta={placesOf(goal)
        .map((step) => step.label)
        .join(' · ')}
      controlLabel={t('card.status', { goal: goal.title, status: label })}
      progress={{
        value: progress,
        max: 100,
        ...(running ? { minimum: expected } : {}),
        parts,
        summary,
        valueText: t('card.progress', { progress }),
      }}
      {...(stepOf ? { note: t('card.stepOf', { goal: stepOf }) } : note ? { note } : {})}
    />
  );
}
