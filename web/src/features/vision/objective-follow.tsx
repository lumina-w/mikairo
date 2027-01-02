import { ListRow, type ListRowProgress, Stack, Text } from '@mikairo/ui';
import { Flag, History, ListChecks, type LucideIcon, Repeat, Wallet } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { SavingDetailDialog } from '@/features/savings/saving-detail-dialog';
import { progressOf, useSavingsText } from '@/features/savings/savings-text';
import {
  type SavingsClock,
  type SavingsPlanList,
  useSavings,
} from '@/features/savings/use-savings';
import { CheckpointTasksDialog } from '@/features/vision/checkpoint-tasks-dialog';
import { type PlanItem, PlanItemLink, SummaryLink } from '@/features/vision/objective-link';
import {
  type Checkpoint,
  type Objective,
  type ObjectiveProgress,
  useObjectiveProgress,
} from '@/features/vision/use-vision';
import { useVisionText } from '@/features/vision/vision-format';
import { usePlanItem } from '@/features/vision/use-plan-item';
import { formatLocalDate } from '@/shared/lib/dates';

type Plan = SavingsPlanList['plans'][number];

interface FollowLine {
  id: string;
  icon: LucideIcon;
  title: string;
  description: string;
  /** How far it is; what has nothing to compare with yet has no bar. */
  progress?: ListRowProgress;
  /** Its page; the goal or habit whose summary opens, or the tasks or plan whose detail does. */
  to: string | PlanItem;
  opens?: { tasks: Checkpoint } | { plan: Plan };
}

type LastRecord = NonNullable<ObjectiveProgress['last']>;

/** Where each kind of record is made. */
const RECORDED_IN = {
  habit: '/today',
  savings: '/today',
  task: '/today',
  value: '/today',
} as const satisfies Record<LastRecord['kind'], string>;

/**
 * How an objective advances in each module: each habit, goal, list of tasks and savings plan with
 * its bar and its percentage, and the last thing recorded (flow 27, step 5). Each opens its detail
 * over the page. What can be planned is in the menu of its own period.
 */
export function ObjectiveFollow({
  objective,
  clock,
  timeZone,
  online,
}: {
  objective: Objective;
  clock: SavingsClock;
  timeZone: string;
  online: boolean;
}) {
  const { t, i18n } = useTranslation('vision');
  const { amount, checkpointName, percent } = useVisionText();
  const currency = objective.currency ?? 'cop';
  const savingsText = useSavingsText(currency);
  const { openItem, summary } = usePlanItem();
  const [opened, setOpened] = useState<FollowLine['opens']>();
  const { data } = useObjectiveProgress(objective.id, online);
  const saves = objective.savings_plans > 0;
  const savings = useSavings(objective.id, clock, online, saves);
  if (!data) return null;
  const { habits, goals, last } = data;
  // The tasks of a period that became the goal of its quarter are in the bar of that goal.
  const lists = objective.checkpoints.filter((row) => row.tasks_count > 0 && !row.goal);
  const bar = (value: number): ListRowProgress => ({
    value,
    max: 100,
    valueText: percent(value),
    tone: value >= 100 ? 'success' : 'action',
  });
  const lines: FollowLine[] = [
    ...habits.map((habit) => ({
      id: habit.id,
      icon: Repeat,
      title: habit.title,
      description:
        habit.due === 0
          ? t('follow.habitNew')
          : [
              t('follow.habit', { met: habit.met, due: habit.due }),
              habit.current_streak > 1
                ? t('follow.streak', { streak: habit.current_streak })
                : undefined,
            ]
              .filter(Boolean)
              .join(' · '),
      ...(habit.due > 0 ? { progress: bar(Math.round((habit.met / habit.due) * 100)) } : {}),
      to: { kind: 'habit' as const, id: habit.id },
    })),
    ...goals.map((goal) => ({
      id: goal.id,
      icon: Flag,
      title: goal.title,
      description: t('follow.goal'),
      progress: bar(goal.progress_pct),
      to: { kind: 'goal' as const, id: goal.id },
    })),
    ...lists.map((row) => ({
      id: `tasks:${row.id}`,
      icon: ListChecks,
      title: t('follow.tasks', { period: checkpointName(row) }),
      description: t('checkpoint.tasksDone', { done: row.tasks_done, total: row.tasks_count }),
      progress: bar(Math.floor((row.tasks_done / row.tasks_count) * 100)),
      to: `/vision/objectives/${objective.id}/checkpoints/${row.id}`,
      opens: { tasks: row },
    })),
    ...(saves ? (savings.data?.plans ?? []) : []).map((plan) => ({
      id: `savings:${plan.id}`,
      icon: Wallet,
      title: plan.name,
      description: [savingsText.figure(plan), savingsText.stateLabel(plan)].join(' · '),
      progress: bar(progressOf(plan)),
      to: `/vision/objectives/${objective.id}/savings/${plan.id}`,
      opens: { plan },
    })),
    ...(last
      ? [
          {
            id: 'last',
            icon: History,
            title: t('follow.last'),
            description: [
              last.title,
              last.value === null ? undefined : amount(measureOf(last), last.value),
              formatLocalDate(last.local_date, i18n.language, { day: 'numeric', month: 'long' }),
            ]
              .filter(Boolean)
              .join(' · '),
            to: RECORDED_IN[last.kind],
          },
        ]
      : []),
  ];
  return (
    <Stack as="section" gap={2} aria-labelledby="objective-follow">
      <Text as="h2" id="objective-follow" variant="heading3">
        {t('follow.title')}
      </Text>
      <Text tone="muted">{t(lines.length > 0 ? 'follow.about' : 'follow.nothing')}</Text>
      {lines.length > 0 ? (
        <Stack as="ul" gap={2} columns={2} aria-label={t('follow.title')}>
          {lines.map(({ id, to, opens, ...line }) => (
            <ListRow key={id} as="li" {...line} control="chevron" asChild>
              {typeof to !== 'string' ? (
                <PlanItemLink item={to} onOpen={openItem} />
              ) : opens ? (
                <SummaryLink to={to} onOpen={() => setOpened(opens)} />
              ) : (
                <Link to={to} />
              )}
            </ListRow>
          ))}
        </Stack>
      ) : null}
      {summary}
      {opened && 'tasks' in opened ? (
        <CheckpointTasksDialog
          objective={objective}
          checkpoint={opened.tasks}
          today={clock.today}
          timeZone={timeZone}
          onClose={() => setOpened(undefined)}
        />
      ) : null}
      {opened && 'plan' in opened ? (
        <SavingDetailDialog
          saving={{
            area: objective.area,
            currency,
            name: opened.plan.name,
            objective: objective.id,
            objective_title: objective.title,
            plan: opened.plan.id,
            saved: opened.plan.saved,
            state: opened.plan.state,
            total: opened.plan.total,
          }}
          clock={clock}
          onClose={() => setOpened(undefined)}
        />
      ) : null}
    </Stack>
  );
}

/** The measure a record was made in, as the amounts of the vision take it. */
const measureOf = ({ unit, currency }: LastRecord) =>
  ({ unit, currency }) as Pick<Objective, 'currency' | 'unit'>;
