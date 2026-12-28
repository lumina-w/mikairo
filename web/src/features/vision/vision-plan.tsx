import {
  Banner,
  Button,
  HabitCardSkeleton,
  ObjectivePlanCard,
  type ObjectivePlanCardGroup,
  type ObjectivePlanCardLine,
  PeriodNavigator,
  type PeriodNavigatorCurrentProps,
  SkeletonRegion,
  Stack,
  Text,
} from '@mikairo/ui';
import {
  CalendarRange,
  CircleCheck,
  CircleX,
  Flag,
  Hourglass,
  ListChecks,
  Lock,
  Plus,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { formatMoney } from '@/features/savings/savings-text';
import { PRIORITIES } from '@/features/vision/objective-draft';
import { needsLook, type PlanEntry } from '@/features/vision/plan-summary';
import { useVisionPlan } from '@/features/vision/use-vision-plan';
import { matchesPlan, type VisionFilters } from '@/features/vision/filter-matches';
import { VisionFilterBar } from '@/features/vision/vision-filters';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { describeError } from '@/shared/api/describe-error';
import type { LocalDate, WeekStartDay } from '@/shared/lib/dates';

const STATES = {
  locked: { icon: Lock, tone: 'neutral' },
  missed: { icon: CircleX, tone: 'warning' },
  open: { icon: Hourglass, tone: 'info' },
  reached: { icon: CircleCheck, tone: 'success' },
} as const;

/** What needs a look first, then by priority and by deadline (flow 26, decision 8). */
const byUrgency = (a: PlanEntry, b: PlanEntry) =>
  Number(needsLook(b)) - Number(needsLook(a)) ||
  PRIORITIES.indexOf(a.objective.priority) - PRIORITIES.indexOf(b.objective.priority) ||
  a.objective.deadline.localeCompare(b.objective.deadline);

/** The words and the links of what an objective has in the quarter. */
function usePlanGroups(quarterEnd: LocalDate | undefined, today: LocalDate) {
  const { t, i18n } = useTranslation('vision');
  const text = useVisionText();

  const checkpointGroup = (
    { objective }: PlanEntry,
    { checkpoint, state, goal, tasks, routine_lists: lists }: PlanEntry['checkpoints'][number],
  ): ObjectivePlanCardGroup => {
    const page = `/vision/objectives/${objective.id}/checkpoints/${checkpoint.id}`;
    const { expected_value: expected, final_value: final } = checkpoint;
    const value = final ?? objective.current_value;
    const lines: ObjectivePlanCardLine[] = [
      ...(goal
        ? [
            {
              id: 'goal',
              icon: Flag,
              label: goal.title,
              detail: t('plan.goal', { progress: text.percent(goal.progress_pct) }),
              link: <Link to={`/goals/${goal.id}`} />,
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
      lines,
      ...(state === 'open' ? { emptyLabel: t('plan.nothing') } : {}),
    };
  };

  const savingsGroup = ({ objective, savings }: PlanEntry): ObjectivePlanCardGroup[] => {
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

  /** The way to give an objective a checkpoint while the quarter can still take one. */
  const addGroup = ({ objective }: PlanEntry): ObjectivePlanCardGroup[] =>
    objective.status === 'active' && quarterEnd && quarterEnd >= today
      ? [
          {
            id: 'add',
            lines: [
              {
                id: 'add',
                icon: Plus,
                label: t('plan.add'),
                detail: t('plan.addHint'),
                link: <Link to={`/vision/objectives/${objective.id}#objective-checkpoints`} />,
              },
            ],
          },
        ]
      : [];

  return (entry: PlanEntry) => [
    ...entry.checkpoints.map((line) => checkpointGroup(entry, line)),
    ...savingsGroup(entry),
    ...(entry.checkpoints.length === 0 ? addGroup(entry) : []),
  ];
}

/**
 * The plan of a quarter (flow 26): what each objective has in it, from what needs a look to what
 * can wait. It only reads; each line opens the page of that plan.
 */
export function VisionPlanView({
  year,
  quarter,
  onQuarter,
  today,
  weekStartDay,
  online,
  filters,
  onFilters,
}: {
  year: number;
  quarter: number;
  onQuarter: (quarter: number) => void;
  today: LocalDate;
  weekStartDay: WeekStartDay;
  online: boolean;
  filters: VisionFilters;
  onFilters: (filters: VisionFilters) => void;
}) {
  const { t } = useTranslation('vision');
  const plan = useVisionPlan(year, quarter, today, weekStartDay, online);
  const { areaOf } = useVisionAreas();
  const text = useVisionText();
  const groupsOf = usePlanGroups(plan.data?.period_end, today);
  const current = Math.ceil(Number(today.slice(5, 7)) / 3);
  const backToCurrent: PeriodNavigatorCurrentProps =
    year === Number(today.slice(0, 4)) && quarter !== current
      ? { currentLabel: t('plan.current'), onCurrent: () => onQuarter(current) }
      : {};
  const shown = (plan.data?.objectives ?? [])
    .filter((entry) => matchesPlan(entry, filters))
    .sort(byUrgency);
  const planned = shown.filter((entry) => entry.checkpoints.length > 0);
  const without = shown.filter((entry) => entry.checkpoints.length === 0);
  const cards = (entries: readonly PlanEntry[], label: string) => (
    <Stack as="ul" columns={2} gap={4} aria-label={label}>
      {entries.map((entry) => (
        <ObjectivePlanCard
          key={entry.objective.id}
          as="li"
          area={areaOf(entry.objective.area)}
          title={entry.objective.title}
          link={<Link to={`/vision/objectives/${entry.objective.id}`} />}
          progressText={text.pace({ ...entry.objective, expected_pct: entry.expected_pct })}
          groups={groupsOf(entry)}
        />
      ))}
    </Stack>
  );

  let body;
  if (plan.data)
    body = (
      <>
        <VisionFilterBar
          view="plan"
          year={year}
          count={shown.length}
          filters={filters}
          onFilters={onFilters}
        />
        {shown.length === 0 && plan.data.objectives.length > 0 ? (
          <Text tone="muted">{t('board.noneMatches')}</Text>
        ) : planned.length === 0 ? (
          <Text tone="muted">{t('plan.empty')}</Text>
        ) : (
          cards(planned, t('plan.list'))
        )}
        {without.length > 0 ? (
          <Stack as="section" gap={3} aria-labelledby="plan-without">
            <Text as="h2" id="plan-without" variant="heading3">
              {t('plan.withoutTitle')}
            </Text>
            {cards(without, t('plan.withoutTitle'))}
          </Stack>
        ) : null}
      </>
    );
  else if (plan.error)
    body = (
      <Banner
        tone="error"
        title={t('plan.failed')}
        dismissLabel={t('dismiss')}
        action={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            onClick={() => void plan.refetch()}
          >
            {t('retry')}
          </Button>
        }
      >
        {describeError(plan.error)}
      </Banner>
    );
  else
    body = (
      <SkeletonRegion label={t('loading')}>
        <HabitCardSkeleton />
      </SkeletonRegion>
    );

  return (
    <Stack gap={5}>
      <PeriodNavigator
        aria-label={t('plan.quarter')}
        label={text.periodName({ span: 'quarter', number: quarter })}
        previousLabel={t('plan.previous')}
        nextLabel={t('plan.next')}
        onPrevious={() => onQuarter(quarter - 1)}
        onNext={() => onQuarter(quarter + 1)}
        {...(quarter === 1 ? { previousDisabledReason: t('plan.firstQuarter') } : {})}
        {...(quarter === 4 ? { nextDisabledReason: t('plan.lastQuarter') } : {})}
        {...backToCurrent}
      />
      {body}
    </Stack>
  );
}
