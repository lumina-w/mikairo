import { Button, GoalPaceRow, ListRow, ListSection, MetricRow, Stack, Text } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, CornerDownRight, ListChecks, Pencil, Target, Telescope } from 'lucide-react';
import { type ReactElement, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { useMetricRowProps } from '@/features/goals/goal-metric-format';
import { inClosingWindow } from '@/features/goals/goal-periods';
import { minimumReached, recordable } from '@/features/goals/goal-standing';
import { RecordValue } from '@/features/goals/record-value';
import { type Goal, type GoalMetric, type Subgoal, useAllGoals } from '@/features/goals/use-goals';
import { useGoalPeriod } from '@/features/goals/use-goal-period';
import { useGoalPlaces, useGoalTrail } from '@/features/goals/use-goal-places';
import { DetailDialog, DetailPanel } from '@/features/today/detail/detail-dialog';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useOnline } from '@/shared/hooks/use-online';
import { deviceTimeZone, todayIn, weekRuleOf, weekStartDayOn } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

type Recording = { metric: GoalMetric; owner: Goal | Subgoal };

function Fact({ label, children }: { label: string; children: string }) {
  return (
    <Stack gap={1}>
      <Text as="h3" variant="label" tone="muted">
        {label}
      </Text>
      <Text>{children}</Text>
    </Stack>
  );
}

/**
 * The summary of a goal over the page (flow 14): its pace, the objective it is for, its metrics and
 * its plan, with Edit as its one action. Opened by id from any page; a sub-goal shows its goal. A
 * step or the goal above takes the place of the one on screen, and so does the sheet that records a
 * value: nothing opens on top of it.
 */
export function GoalSummaryDialog({
  goalId,
  record = false,
  onClose,
}: {
  goalId: string;
  /** Goes straight to recording a value; with several metrics, to the tab that lists them. */
  record?: boolean;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation('goals');
  const me = useMe();
  const online = useOnline();
  const openForm = useOpenForm();
  const navigate = useNavigate();
  const goals = useAllGoals();
  const rowProps = useMetricRowProps();
  const placesOf = useGoalPlaces();
  const trailOf = useGoalTrail();
  const [shown, setShown] = useState(goalId);
  const [recording, setRecording] = useState<Recording>();
  const [asked, setAsked] = useState(record);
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
  const steps = all.filter(({ parent }) => parent === goal.id);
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
  const metricList = (owner: Goal | Subgoal) => {
    const open = recordable(owner, today);
    return (
      <Stack as="ul" gap={4}>
        {owner.metrics.map((metric, index) => {
          const base = rowProps(metric, metric.habit ? titles.get(metric.habit) : undefined);
          const add = open.includes(metric)
            ? {
                addValueLabel: t('actions.record'),
                onAddValue: () => setRecording({ metric, owner }),
              }
            : {};
          return (
            <MetricRow
              key={metric.id}
              as="li"
              divider={index > 0}
              {...base}
              {...add}
              closed={owner.status !== 'active'}
            />
          );
        })}
      </Stack>
    );
  };

  const summary = {
    value: 'summary',
    label: t('detail.summary'),
    panel: (
      <Stack gap={4}>
        <GoalPaceRow
          title={t(`horizonGoal.${goal.horizon}`)}
          horizonLabel={period.line(goal)}
          progress={goal.progress_pct}
          expected={goal.expected_pct}
          minimumReached={minimumReached(goal)}
          status={goal.status}
          statusLabel={t(`status.${goal.status}`)}
          labels={{ progress: t('pace.progress'), expected: t('pace.expected') }}
          progressText={(progress, expected) => t('pace.text', { progress, expected })}
          locale={i18n.language}
        />
        <ListSection title={t('detail.leads')}>
          {goal.objective ? (
            pageRow(
              'objective',
              0,
              goal.objective.title,
              <Link to={`/vision/objectives/${goal.objective.id}`} onClick={onClose} />,
              Telescope,
              t('detail.objective'),
            )
          ) : (
            <ListRow
              as="li"
              icon={Telescope}
              title={t('card.noObjective')}
              description={t('detail.noObjectiveHint')}
            />
          )}
          {above.map((item, index) => goalRow(item, index + 1, CornerDownRight))}
        </ListSection>
        <Fact label={t('detail.why')}>{goal.why}</Fact>
        <Fact label={t('detail.verification')}>{goal.verification}</Fact>
      </Stack>
    ),
  };
  const metrics = {
    value: 'metrics',
    label: t('detail.metrics'),
    panel: (
      <Stack gap={5}>
        {metricList(goal)}
        {goal.subgoals.map((sub) => (
          <Stack as="section" key={sub.id} gap={3}>
            <Text as="h3" variant="label" tone="muted">
              {sub.title}
            </Text>
            {metricList(sub)}
          </Stack>
        ))}
      </Stack>
    ),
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
      defaultTab={asked ? 'metrics' : 'summary'}
      action={
        inClosingWindow(goal, today)
          ? {
              label: t('card.close'),
              icon: Check,
              onSelect: () => void navigate(`/goals/${goal.id}?tab=closing`),
            }
          : goal.status === 'active' && goal.period_end >= today
            ? {
                label: t('actions.edit'),
                icon: Pencil,
                onSelect: () => openForm(`/goals/${goal.id}/edit`),
                disabledReason: online ? undefined : t('offline'),
              }
            : undefined
      }
      tabs={[summary, metrics, plan]}
    />
  );
}
