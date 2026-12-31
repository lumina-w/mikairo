import {
  Banner,
  Breadcrumb,
  type BreadcrumbItem,
  Button,
  GoalPaceRow,
  HabitCardSkeleton,
  ListRow,
  ListSection,
  PageTemplate,
  SkeletonRegion,
  Stack,
  StatusPill,
  Tabs,
  Text,
} from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { Clock, Pencil, Plus, RefreshCw, Telescope } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { GoalClosing } from '@/features/goals/goal-closing';
import { goalViewOf, minimumReached } from '@/features/goals/goal-standing';
import { childHorizonOf, creatablePeriods, inClosingWindow } from '@/features/goals/goal-periods';
import { MAX_SUBGOALS } from '@/features/goals/goal-draft';
import { useGoalPeriod } from '@/features/goals/use-goal-period';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { useGoalPlaces } from '@/features/goals/use-goal-places';
import { GoalPlan } from '@/features/goals/goal-plan';
import { GoalMetrics } from '@/features/goals/goal-metrics';
import { type Goal, useAllGoals, useGoal } from '@/features/goals/use-goals';
import { describeError } from '@/shared/api/describe-error';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useOnline } from '@/shared/hooks/use-online';
import {
  formatLocalDate,
  type LocalDate,
  todayIn,
  type WeekRule,
  weekRuleOf,
  weekStartDayOn,
} from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

const TABS = ['summary', 'metrics', 'habits', 'plan', 'closing'] as const;
type Tab = (typeof TABS)[number];
const shortDate = { day: 'numeric', month: 'short' } as const;

function isTab(value: string | null): value is Tab {
  return TABS.some((tab) => tab === value);
}

/** One labelled fact of the summary, such as "Why it matters". */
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

/** The goals of a shorter horizon under this one, its parts, and the way to add either. */
function Steps({ goal, today, weekRule }: { goal: Goal; today: LocalDate; weekRule: WeekRule }) {
  const { t } = useTranslation('goals');
  const openForm = useOpenForm();
  const online = useOnline();
  const all = useAllGoals(online);
  const period = useGoalPeriod(today);
  const steps = (all.data ?? []).filter(({ parent }) => parent === goal.id);
  const open = goal.status === 'active' && goal.period_end >= today;
  const child = childHorizonOf(goal.horizon);
  const start = child
    ? [creatablePeriods(child, today, weekRule)[0], goal.period_start].sort().at(-1)
    : undefined;
  const offline = online ? undefined : t('offline');
  return (
    <>
      {steps.length > 0 ? (
        <ListSection title={t('detail.steps')} footer={t('detail.stepsHint')}>
          {steps.map((step, index) => (
            <ListRow
              key={step.id}
              as="li"
              divider={index > 0}
              title={step.title}
              description={t('detail.stepLine', {
                horizon: t(`horizonGoal.${step.horizon}`),
                period: period.name(step),
                progress: Math.round(step.progress_pct),
              })}
              control="chevron"
              asChild
            >
              <RouterLink to={`/goals/${step.id}`} />
            </ListRow>
          ))}
        </ListSection>
      ) : null}
      {open ? (
        <Stack direction="horizontal" gap={2} wrap justify="end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            {...blockedBy(
              offline ??
                (goal.subgoals.length >= MAX_SUBGOALS ? t('actions.subgoalLimit') : undefined),
            )}
            onClick={() => openForm(`/goals/new?subgoal_of_id=${goal.id}`)}
          >
            {t('actions.addSubgoal')}
          </Button>
          {child && start && start <= goal.period_end ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={Plus}
              {...blockedBy(offline)}
              onClick={() =>
                openForm(`/goals/new?horizon=${child}&period_start=${start}&parent_id=${goal.id}`)
              }
            >
              {t(`actions.addChild.${goal.horizon}`)}
            </Button>
          ) : null}
        </Stack>
      ) : null}
    </>
  );
}

function Summary({ goal, today, weekRule }: { goal: Goal; today: LocalDate; weekRule: WeekRule }) {
  const { t, i18n } = useTranslation('goals');
  const pace = (
    title: string,
    item: Pick<Goal, 'progress_pct' | 'expected_pct' | 'status' | 'metrics'>,
  ) => (
    <GoalPaceRow
      title={title}
      horizonLabel={t(`horizonGoal.${goal.horizon}`)}
      progress={item.progress_pct}
      expected={item.expected_pct}
      minimumReached={minimumReached(item)}
      status={item.status}
      statusLabel={t(`status.${item.status}`)}
      labels={{ progress: t('pace.progress'), expected: t('pace.expected') }}
      progressText={(progress, expected) => t('pace.text', { progress, expected })}
      locale={i18n.language}
    />
  );
  return (
    <Stack gap={6}>
      {pace(goal.title, goal)}
      {goal.objective ? (
        <ListSection title={t('detail.leads')}>
          <ListRow
            as="li"
            icon={Telescope}
            title={goal.objective.title}
            description={t('detail.objective')}
            control="chevron"
            asChild
          >
            <RouterLink to={`/vision/objectives/${goal.objective.id}`} />
          </ListRow>
        </ListSection>
      ) : null}
      <Stack gap={4}>
        <Fact label={t('detail.why')}>{goal.why}</Fact>
        <Fact label={t('detail.verification')}>{goal.verification}</Fact>
        <Fact label={t('detail.deadline')}>
          {formatLocalDate(goal.deadline, i18n.language, {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}
        </Fact>
        {goal.notes ? <Fact label={t('detail.notes')}>{goal.notes}</Fact> : null}
      </Stack>
      {goal.subgoals.length > 0 ? (
        <Stack as="section" gap={3}>
          <Text as="h2" variant="heading3">
            {t('detail.subgoals')}
          </Text>
          {goal.subgoals.map((sub) => (
            <Stack key={sub.id}>{pace(sub.title, sub)}</Stack>
          ))}
        </Stack>
      ) : null}
      <Steps goal={goal} today={today} weekRule={weekRule} />
    </Stack>
  );
}

function Habits({ goal, titles }: { goal: Goal; titles: ReadonlyMap<string, string> }) {
  const { t } = useTranslation('goals');
  const linked = [...new Set([...goal.habits, ...goal.subgoals.flatMap((sub) => sub.habits)])];
  if (linked.length === 0) return <Text tone="muted">{t('detail.habitsEmpty')}</Text>;
  return (
    <ListSection title={t('detail.habitsTitle')}>
      {linked.map((id, index) => (
        <ListRow
          key={id}
          as="li"
          divider={index > 0}
          title={titles.get(id) ?? id}
          control="chevron"
          asChild
        >
          <RouterLink to={`/habits/${id}`} />
        </ListRow>
      ))}
    </ListSection>
  );
}

/**
 * `/goals/:id` (flow 14): Summary (pace against the expected one), Metrics (values and readings),
 * Habits and Closing (the window, the result, archive or reschedule). Goals need the network (R30).
 */
export function GoalDetailPage() {
  const { t, i18n } = useTranslation(['goals', 'common']);
  const { id } = useParams();
  const navigate = useNavigate();
  const openForm = useOpenForm();
  const [params, setParams] = useSearchParams();
  const me = useMe();
  const online = useOnline();
  const goal = useGoal(id);
  const placesOf = useGoalPlaces();
  // A week hangs from a month and a month from a quarter, so there are two goals above at most.
  const parent = useGoal(goal.data?.parent ?? undefined);
  const grandparent = useGoal(parent.data?.parent ?? undefined);
  const habits = useLiveQuery(() => db.habits.toArray(), []);
  const titles = new Map((habits ?? []).map((habit) => [habit.id, habit.title]));
  const user = me.data;

  if (goal.isError)
    return (
      <PageTemplate title={t('title')}>
        <Banner
          tone="error"
          title={t('detail.failed')}
          dismissLabel={t('dismiss')}
          action={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              onClick={() => void goal.refetch()}
            >
              {t('retry')}
            </Button>
          }
        >
          {describeError(goal.error)}
        </Banner>
      </PageTemplate>
    );
  if (!user || !goal.data)
    return (
      <PageTemplate title={t('title')}>
        <SkeletonRegion label={t('loading')}>
          <HabitCardSkeleton />
        </SkeletonRegion>
      </PageTemplate>
    );

  const data = goal.data;
  const today = todayIn(user.timezone);
  const weekRule = weekRuleOf(user);
  const asked = params.get('tab');
  // A goal in its closing window, or already closed, opens on what matters now: its close.
  const tab: Tab = isTab(asked)
    ? asked
    : inClosingWindow(data, today) || data.status !== 'active'
      ? 'closing'
      : 'summary';
  const range = t('period.range', {
    start: formatLocalDate(data.period_start, i18n.language, shortDate),
    end: formatLocalDate(data.period_end, i18n.language, shortDate),
  });
  // The plan has the goal's tasks (flow 22) and reads the calendar habits of the goal and of its sub-goals (flow 15).
  const ancestors = [grandparent.data, parent.data].filter((above) => above !== undefined);
  const crumbs: BreadcrumbItem[] = [
    ...placesOf(data).map(({ label, to }) => ({ label, link: <RouterLink to={to} /> })),
    ...ancestors.map((above) => ({
      label: above.title,
      link: <RouterLink to={`/goals/${above.id}`} />,
    })),
    { label: data.title, link: <RouterLink to={`/goals/${data.id}`} />, current: true },
  ];
  const family = new Set([...data.habits, ...data.subgoals.flatMap((subgoal) => subgoal.habits)]);
  const calendarHabits = (habits ?? [])
    .filter((habit) => habit.link_type === 'calendar' && family.has(habit.id))
    .map((habit) => ({ id: habit.id, title: habit.title }));
  const panels: Record<Tab, () => ReactNode> = {
    summary: () => <Summary goal={data} today={today} weekRule={weekRule} />,
    metrics: () => (
      <GoalMetrics
        goal={data}
        today={today}
        weekStartDay={weekStartDayOn(today, weekRule)}
        online={online}
        habitTitles={titles}
      />
    ),
    habits: () => <Habits goal={data} titles={titles} />,
    plan: () => (
      <GoalPlan
        goal={data}
        habits={calendarHabits}
        today={today}
        timeZone={user.timezone}
        weekRule={weekRule}
        online={online}
      />
    ),
    closing: () => <GoalClosing goal={data} today={today} online={online} habitTitles={titles} />,
  };

  return (
    <PageTemplate
      title={data.title}
      sectionMenuLabel={t('common:actions.goToSection')}
      documentTitle={t('common:pageTitle', { page: data.title })}
      description={t('detail.period', { horizon: t(`horizonGoal.${data.horizon}`), range })}
      actions={
        <Stack direction="horizontal" gap={2} wrap>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              const view = goalViewOf(data, today);
              void navigate(view === 'now' ? '/goals' : `/goals?view=${view}`);
            }}
          >
            {t('detail.back')}
          </Button>
          {data.status === 'active' && data.period_end >= today ? (
            <Button
              type="button"
              variant="secondary"
              icon={Pencil}
              onClick={() => openForm(`/goals/${data.id}/edit`)}
            >
              {t('actions.edit')}
            </Button>
          ) : null}
        </Stack>
      }
    >
      <Stack gap={5}>
        <Breadcrumb label={t('detail.breadcrumb')} items={crumbs} />
        {!online ? (
          <Banner tone="info" title={t('title')} dismissLabel={t('dismiss')} action={null}>
            {t('offline')}
          </Banner>
        ) : null}
        {inClosingWindow(data, today) ? (
          <Stack direction="horizontal">
            <StatusPill icon={Clock} tone="warning">
              {t('toClose')}
            </StatusPill>
          </Stack>
        ) : null}
        <Tabs
          aria-label={t('detail.tabs')}
          invalidLabel={t('tabsInvalid')}
          value={tab}
          onValueChange={(value) =>
            setParams(isTab(value) ? { tab: value } : {}, { replace: true })
          }
          items={TABS.map((item) => ({
            value: item,
            label: t(`detail.${item}`),
            panel: item === tab ? panels[item]() : null,
          }))}
        />
      </Stack>
    </PageTemplate>
  );
}
