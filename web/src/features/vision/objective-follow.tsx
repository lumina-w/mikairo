import { Button, ListRow, Menu, Stack, Text } from '@mikairo/ui';
import { Flag, History, ListChecks, type LucideIcon, Repeat, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { formatMoney } from '@/features/savings/savings-text';
import { useCheckpointPlan } from '@/features/vision/checkpoint-plan';
import { type PlanItem, PlanItemLink } from '@/features/vision/objective-link';
import {
  type Objective,
  type ObjectiveProgress,
  useObjectiveProgress,
} from '@/features/vision/use-vision';
import { useVisionText } from '@/features/vision/vision-format';
import { tasksPage } from '@/features/vision/tasks-page-path';
import { usePlanItem } from '@/features/vision/use-plan-item';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';

interface FollowLine {
  id: string;
  icon: LucideIcon;
  title: string;
  description: string;
  /** Where it is changed, or the goal or habit whose summary opens. */
  to: string | PlanItem;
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
 * How an objective advances in each module: its habits, goals, tasks and savings and the last thing
 * recorded, each with the way to where it is changed (flow 27, step 5). "Plan" gives habits, or a
 * goal, to the next open quarter without looking for it among the checkpoints.
 */
export function ObjectiveFollow({
  objective,
  today,
  online,
}: {
  objective: Objective;
  today: LocalDate;
  online: boolean;
}) {
  const { t, i18n } = useTranslation('vision');
  const { amount, checkpointName, percent } = useVisionText();
  const { planOf, dialog } = useCheckpointPlan(objective, today, online);
  const { openItem, summary } = usePlanItem();
  const { data } = useObjectiveProgress(objective.id, online);
  if (!data) return null;
  const { habits, goals, tasks, savings, last } = data;
  const money = (value: number) => formatMoney(value, objective.currency ?? 'cop', i18n.language);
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
      to: { kind: 'habit' as const, id: habit.id },
    })),
    ...goals.map((goal) => ({
      id: goal.id,
      icon: Flag,
      title: goal.title,
      description: t('plan.goal', { progress: percent(goal.progress_pct) }),
      to: { kind: 'goal' as const, id: goal.id },
    })),
    ...(tasks.total > 0
      ? [
          {
            id: 'tasks',
            icon: ListChecks,
            title: t('checkpoint.tasks'),
            description: [
              t('checkpoint.tasksDone', { done: tasks.done, total: tasks.total }),
              tasks.late > 0 ? t('plan.late', { count: tasks.late }) : undefined,
            ]
              .filter(Boolean)
              .join(' · '),
            to: tasksPage(objective),
          },
        ]
      : []),
    ...(savings
      ? [
          {
            id: 'savings',
            icon: Wallet,
            title: t('plan.savings'),
            description:
              savings.pending > 0
                ? t('plan.savingsPending', { amount: money(savings.pending) })
                : t(`plan.savingsState.${savings.state}`),
            to: '/today',
          },
        ]
      : []),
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
  const next = objective.checkpoints.find((row) => row.state === 'open' && planOf(row).length > 0);
  return (
    <Stack as="section" gap={2} aria-labelledby="objective-follow">
      <Stack direction="horizontal" justify="between" align="center" gap={3} wrap>
        <Text as="h2" id="objective-follow" variant="heading3">
          {t('follow.title')}
        </Text>
        {next ? (
          <Menu
            label={t('follow.planNamed', { period: checkpointName(next) })}
            items={planOf(next)}
            trigger={
              <Button type="button" size="sm" variant="secondary" menu>
                {t('follow.planNamed', { period: checkpointName(next) })}
              </Button>
            }
          />
        ) : null}
      </Stack>
      <Text tone="muted">{t(lines.length > 0 ? 'follow.about' : 'follow.nothing')}</Text>
      {lines.length > 0 ? (
        <Stack as="ul" gap={2} columns={2} aria-label={t('follow.title')}>
          {lines.map(({ id, to, ...line }) => (
            <ListRow key={id} as="li" {...line} control="chevron" asChild>
              {typeof to === 'string' ? (
                <Link to={to} />
              ) : (
                <PlanItemLink item={to} onOpen={openItem} />
              )}
            </ListRow>
          ))}
        </Stack>
      ) : null}
      {summary}
      {dialog}
    </Stack>
  );
}

/** The measure a record was made in, as the amounts of the vision take it. */
const measureOf = ({ unit, currency }: LastRecord) =>
  ({ unit, currency }) as Pick<Objective, 'currency' | 'unit'>;
