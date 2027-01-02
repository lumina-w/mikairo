import { Button, ListRow, ListSection, Stack, Text, toast } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArchiveRestore,
  Check,
  CornerDownRight,
  ListChecks,
  Pencil,
  Target,
  Telescope,
} from 'lucide-react';
import { type ReactElement, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { GoalMetricSummary } from '@/features/goals/goal-metric-summary';
import { metricsOf, type OwnedMetric } from '@/features/goals/owned-metrics';
import { GoalCover, GoalState } from '@/features/goals/goal-overview';
import { inClosingWindow } from '@/features/goals/goal-periods';
import { recordable } from '@/features/goals/goal-standing';
import { goalsOfQuarter } from '@/features/goals/quarter-goals';
import { RecordValue } from '@/features/goals/record-value';
import {
  type Goal,
  type GoalMetric,
  useAllGoals,
  useUnarchiveGoal,
} from '@/features/goals/use-goals';
import { useGoalPeriod } from '@/features/goals/use-goal-period';
import { useGoalQuarter } from '@/features/goals/use-goal-quarter';
import { useGoalPlaces, useGoalTrail } from '@/features/goals/use-goal-places';
import {
  type DetailAction,
  DetailDialog,
  DetailPanel,
} from '@/features/today/detail/detail-dialog';
import { describeError } from '@/shared/api/describe-error';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useOnline } from '@/shared/hooks/use-online';
import { deviceTimeZone, todayIn, weekRuleOf, weekStartDayOn } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/**
 * The summary of a goal over the page (flow 14): why it matters and its pace, the objective it is
 * for, how each of its metrics moves and its plan, with one action: closing it while it waits for
 * it, editing it while it is open, restoring it once archived. Opened by id from any page; a sub-goal shows its goal. A
 * step or the goal above takes the place of the one on screen, and so does the sheet that records a
 * value: nothing opens on top of it.
 */
export function GoalSummaryDialog({
  goalId,
  record = false,
  onClose,
}: {
  goalId: string;
  /** Goes straight to recording a value; with several metrics, to the tab where one is chosen. */
  record?: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation('goals');
  const me = useMe();
  const online = useOnline();
  const openForm = useOpenForm();
  const navigate = useNavigate();
  const goals = useAllGoals();
  const restore = useUnarchiveGoal();
  const placesOf = useGoalPlaces();
  const quarterOf = useGoalQuarter();
  const trailOf = useGoalTrail();
  const [shown, setShown] = useState(goalId);
  const [recording, setRecording] = useState<OwnedMetric>();
  const [asked, setAsked] = useState(record);
  /** The metric chosen in its tab, which is the one on screen again once its value is saved. */
  const [chosen, setChosen] = useState<string>();
  const habits = useLiveQuery(() => db.habits.toArray(), []);
  const today = todayIn(me.data?.timezone ?? deviceTimeZone());
  const period = useGoalPeriod(today);

  const all = goals.data ?? [];
  const goal = all.find((item) => item.id === shown || item.subgoals.some((s) => s.id === shown));
  if (!goal)
    return (
      <DetailDialog
        title={t('detail.summaryTitle')}
        path={[]}
        detailTo={`/goals/${shown}`}
        onClose={onClose}
        tabs={[
          {
            value: 'summary',
            label: t('detail.summary'),
            panel: (
              <DetailPanel
                loading={goals.isPending && online}
                error={goals.error}
                onRetry={() => void goals.refetch()}
              >
                {goals.isError ? null : (
                  <Text tone="muted">{t(online ? 'detail.missing' : 'offline')}</Text>
                )}
              </DetailPanel>
            ),
          },
        ]}
      />
    );

  const own = recordable(goal, today);
  const [only] = own;
  const direct = asked && own.length === 1 && only ? { metric: only, owner: goal } : undefined;
  const sheet = recording ?? direct;
  if (sheet)
    return (
      <RecordValue
        {...sheet}
        today={today}
        weekStartDay={weekStartDayOn(today, weekRuleOf(me.data))}
        // Opened from the card it goes back to the page; from the summary, to the summary.
        onClose={() => (recording ? setRecording(undefined) : onClose())}
      />
    );

  const titles = new Map((habits ?? []).map((habit) => [habit.id, habit.title]));
  const linked = [...new Set([...goal.habits, ...goal.subgoals.flatMap((sub) => sub.habits)])];
  const above: Goal[] = [];
  for (let up = all.find(({ id }) => id === goal.parent); up && above.length < 2;) {
    above.unshift(up);
    const { parent } = up;
    up = all.find(({ id }) => id === parent);
  }
  const { objective } = goal;
  const quarter = quarterOf(goal);
  // The quarterly objective is already a row when the goal hangs from it.
  const stage = above.some(({ id }) => id === quarter?.goal) ? undefined : quarter;
  const stageTo = stage?.goal
    ? `/goals/${stage.goal}`
    : objective && `/vision/objectives/${objective.id}`;
  const children = all.filter(({ parent }) => parent === goal.id);
  // A main objective also gathers the goals of its objective that are for its quarter.
  const steps =
    goal.horizon === 'quarterly'
      ? [
          ...new Set([
            ...goalsOfQuarter(all, {
              goal: goal.id,
              checkpoint: goal.checkpoint,
              objective: goal.objective?.id,
              from: goal.period_start,
              to: goal.period_end,
            }),
            ...children,
          ]),
        ]
      : children;
  const goalRow = (item: Goal, index: number, icon: typeof Target) => (
    <ListRow
      key={item.id}
      as="li"
      divider={index > 0}
      icon={icon}
      title={item.title}
      description={t('detail.stepLine', {
        horizon: t(`horizonGoal.${item.horizon}`),
        period: period.name(item),
        progress: Math.round(item.progress_pct),
      })}
      control="button"
      action={
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={t('actions.openNamed', { goal: item.title })}
          onClick={() => {
            setAsked(false);
            setChosen(undefined);
            setShown(item.id);
          }}
        >
          {t('actions.see')}
        </Button>
      }
    />
  );
  const pageRow = (
    key: string,
    index: number,
    title: string,
    link: ReactElement,
    icon: typeof Target,
    description?: string,
  ) => (
    <ListRow
      key={key}
      as="li"
      asChild
      control="chevron"
      divider={index > 0}
      icon={icon}
      title={title}
      {...(description ? { description } : {})}
    >
      {link}
    </ListRow>
  );
  /** Where the value of a computed metric comes from, in the page that has it. */
  const originOf = ({ habit, process_source: source }: GoalMetric) => {
    if (habit) return `/habits/${habit}`;
    if (source === 'savings_total')
      return goal.objective ? `/vision/objectives/${goal.objective.id}` : undefined;
    return source === 'plan_progress' || source === 'task_progress'
      ? `/goals/${goal.id}?tab=plan`
      : undefined;
  };
  const offline = online ? undefined : t('offline');
  // The dialog is closed by then, so a failure is told in a toast.
  const bringBack = () =>
    void restore.mutateAsync(goal.id).then(
      () => toast(t('archived.restored'), { tone: 'success' }),
      (reason: unknown) => toast(describeError(reason)),
    );
  let action: DetailAction | undefined;
  if (inClosingWindow(goal, today))
    action = {
      label: t('card.close'),
      icon: Check,
      onSelect: () => void navigate(`/goals/${goal.id}?tab=closing`),
    };
  else if (goal.status === 'active' && goal.period_end >= today)
    action = {
      label: t('actions.edit'),
      icon: Pencil,
      onSelect: () => openForm(`/goals/${goal.id}/edit`),
      disabledReason: offline,
    };
  else if (goal.status === 'archived')
    action = {
      label: t('archived.restore'),
      icon: ArchiveRestore,
      onSelect: bringBack,
      disabledReason: offline,
    };

  const summary = {
    value: 'summary',
    label: t('detail.summary'),
    panel: (
      <Stack gap={4}>
        <GoalState goal={goal} today={today} />
        <GoalCover goal={goal} today={today} layout="split" headingLevel={3} />
        <ListSection title={t('detail.leads')}>
          {objective ? (
            pageRow(
              'objective',
              0,
              objective.title,
              <Link to={`/vision/objectives/${objective.id}`} onClick={onClose} />,
              Telescope,
              t('detail.objective'),
            )
          ) : quarter ? null : (
            <ListRow
              as="li"
              icon={Telescope}
              title={t('card.noObjective')}
              description={t('detail.noObjectiveHint')}
            />
          )}
          {stage && stageTo
            ? pageRow(
                'quarter',
                objective ? 1 : 0,
                stage.title,
                <Link to={stageTo} onClick={onClose} />,
                CornerDownRight,
                t('detail.ofQuarter', { quarter: stage.quarter }),
              )
            : null}
          {above.map((item, index) =>
            goalRow(item, index + (objective ? 1 : 0) + (stage ? 1 : 0), CornerDownRight),
          )}
        </ListSection>
        <Stack gap={1}>
          <Text as="h3" variant="label" tone="muted">
            {t('detail.verification')}
          </Text>
          <Text>{goal.verification}</Text>
        </Stack>
      </Stack>
    ),
  };
  const everyMetric = metricsOf(goal);
  const metric =
    everyMetric.find((item) => item.metric.id === chosen) ??
    (asked ? everyMetric.find((item) => own.includes(item.metric)) : undefined) ??
    everyMetric[0];
  const metrics = {
    value: 'metrics',
    label: t('detail.metrics'),
    empty: !metric,
    panel: metric ? (
      <GoalMetricSummary
        goal={goal}
        shown={metric}
        today={today}
        online={online}
        habitTitles={titles}
        originOf={originOf}
        onLeave={onClose}
        onShow={setChosen}
        onRecord={(next) => {
          setChosen(next.metric.id);
          setRecording(next);
        }}
      />
    ) : null,
  };
  const plan = {
    value: 'plan',
    label: t('detail.plan'),
    empty: steps.length + goal.subgoals.length + linked.length === 0,
    panel: (
      <Stack gap={4}>
        {steps.length > 0 ? (
          <ListSection title={t('detail.steps')} footer={t('detail.stepsHint')}>
            {steps.map((item, index) => goalRow(item, index, Target))}
          </ListSection>
        ) : null}
        {goal.subgoals.length > 0 ? (
          <ListSection title={t('subgoals')}>
            {goal.subgoals.map((sub, index) => (
              <ListRow
                key={sub.id}
                as="li"
                divider={index > 0}
                title={sub.title}
                description={placesOf({ area: goal.area, category: sub.category })[1]?.label ?? ''}
                value={t('card.percent', { progress: Math.round(sub.progress_pct) })}
              />
            ))}
          </ListSection>
        ) : null}
        {linked.length > 0 ? (
          <ListSection title={t('detail.habitsTitle')}>
            {linked.map((id, index) =>
              pageRow(
                id,
                index,
                titles.get(id) ?? '',
                <Link to={`/habits/${id}`} onClick={onClose} />,
                ListChecks,
              ),
            )}
          </ListSection>
        ) : null}
      </Stack>
    ),
  };
  return (
    <DetailDialog
      key={goal.id}
      title={goal.title}
      path={trailOf(goal, today)}
      detailTo={`/goals/${goal.id}`}
      onClose={onClose}
      defaultTab={asked || chosen ? 'metrics' : 'summary'}
      action={action}
      tabs={[summary, metrics, plan]}
    />
  );
}
