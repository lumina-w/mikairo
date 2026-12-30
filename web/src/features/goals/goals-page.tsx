import {
  Banner,
  Button,
  EmptyState,
  HabitCardSkeleton,
  SkeletonRegion,
  Stack,
  Tabs,
} from '@mikairo/ui';
import { Plus, RefreshCw, ShoppingBag } from 'lucide-react';
import { type ReactElement, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { MainPage } from '@/app/layout/main-page';
import { useMe } from '@/features/account/use-me';
import { GoalCard } from '@/features/goals/goal-card';
import {
  creatablePeriods,
  GOAL_HORIZONS,
  inClosingWindow,
  isHorizon,
} from '@/features/goals/goal-periods';
import { GOAL_VIEWS, type GoalView, goalViewOf } from '@/features/goals/goal-standing';
import { GoalSummaryDialog } from '@/features/goals/goal-summary-dialog';
import { GoalsMenu } from '@/features/goals/goals-menu';
import { type Goal, useAllGoals, useGoalLocks } from '@/features/goals/use-goals';
import { useGoalOrganize } from '@/features/goals/use-goal-organize';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { type ItemLevel, nestGroups } from '@/features/today/organize/nested-groups';
import type { ChosenValues } from '@/features/today/organize/organize';
import { useOrganize } from '@/features/today/organize/use-organize';
import { TodayGroupedSection, TodaySection } from '@/features/today/today-section';
import { TodaySections } from '@/features/today/today-section-menu';
import { describeError } from '@/shared/api/describe-error';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useOnline } from '@/shared/hooks/use-online';
import { deviceTimeZone, type LocalDate, todayIn, weekRuleOf } from '@/shared/lib/dates';

type RenderGoal = (goal: Goal, headingLevel: ItemLevel) => ReactElement;

/** The goals of a tab, filtered, grouped and sorted: by area and category until told otherwise. */
function GoalList({
  goals,
  view,
  today,
  asked,
  render,
}: {
  goals: readonly Goal[];
  view: GoalView;
  today: LocalDate;
  /** The filters the address brings. */
  asked: ChosenValues;
  render: RenderGoal;
}) {
  const { t } = useTranslation('goals');
  const title = t(`views.${view}`);
  const { groups, grouping, section, sheet } = useOrganize({
    id: 'goals',
    title,
    items: goals,
    nameOf: (goal) => goal.title,
    emptyText: t('filters.empty'),
    initial: asked,
    ...useGoalOrganize(goals, view),
  });
  return (
    <>
      <TodayGroupedSection
        id="goals"
        day={`${today}/${view}`}
        title={title}
        progress={t('count', { count: goals.length })}
        {...section}
        groups={nestGroups(groups, {
          grouping,
          // Nothing is ticked off here: a group says how many goals it has.
          count: (items) => ({
            done: 0,
            total: items.length,
            progress: t('count', { count: items.length }),
          }),
          render,
        })}
      />
      {sheet}
    </>
  );
}

/**
 * `/goals` (flow 13): the goals of the month and of the week in the tabs Active, Upcoming and
 * History (`?view=`), organized as the sections of Today, with the ones to close first. A quarter is
 * an objective of the vision (R34). A goal opens its summary over the page. Goals need the network
 * (R30).
 */
export function GoalsPage() {
  return (
    <TodaySections>
      <Goals />
    </TodaySections>
  );
}

function Goals() {
  const { t } = useTranslation('goals');
  const navigate = useNavigate();
  const openForm = useOpenForm();
  const [params, setParams] = useSearchParams();
  const online = useOnline();
  const me = useMe();
  const all = useAllGoals(online);
  const locks = useGoalLocks(online);
  const [opened, setOpened] = useState<{ id: string; record: boolean }>();
  const [failure, setFailure] = useState<string>();
  const user = me.data;
  const today = todayIn(user?.timezone ?? deviceTimeZone());

  // The vision of a year lived here before it was a module (flow 26).
  const year = params.get('year');
  if (year) return <Navigate to={`/vision?year=${encodeURIComponent(year)}`} replace />;

  const chosen = params.get('view');
  // Archived was a tab of its own before the history.
  const view =
    GOAL_VIEWS.find((item) => item === chosen) ?? (chosen === 'archived' ? 'past' : 'now');
  const go = (next: GoalView) => setParams(next === 'now' ? {} : { view: next }, { replace: true });
  const horizon = params.get('horizon');
  const asked: ChosenValues = {
    area: params.getAll('area'),
    category: params.getAll('category'),
    period: isHorizon(horizon) ? [horizon] : [],
  };

  const goals = (all.data ?? []).filter((goal) => goal.horizon !== 'quarterly');
  const due = goals.filter((goal) => inClosingWindow(goal, today));
  const inView = (item: GoalView) =>
    goals.filter((goal) => goalViewOf(goal, today) === item && !due.includes(goal));
  // The quarter view of the vision will hold these; until then they stay in reach here.
  const quarters = (all.data ?? []).filter(
    (goal) => goal.horizon === 'quarterly' && !goal.objective && goal.status === 'active',
  );
  const shown = inView(view);
  const locked = GOAL_HORIZONS.flatMap(
    (item) => locks.data?.filter((lock) => lock.horizon === item) ?? [],
  );

  const create = () => {
    const start =
      view === 'next'
        ? `&period_start=${creatablePeriods('monthly', today, weekRuleOf(user))[1]}`
        : '';
    openForm(`/goals/new?horizon=monthly${start}`);
  };
  const createButton = (
    <Button
      type="button"
      icon={Plus}
      onClick={create}
      {...blockedBy(online ? undefined : t('offline'))}
    >
      {t('new')}
    </Button>
  );
  // The empty tab offers the same button, so the title line leaves it out.
  const offered = online && Boolean(all.data) && shown.length === 0 && view !== 'past';

  const card: RenderGoal = (goal, headingLevel) => (
    <GoalCard
      key={goal.id}
      goal={goal}
      parentTitle={goal.parent_title ?? undefined}
      today={today}
      online={online}
      headingLevel={headingLevel}
      onOpen={() => setOpened({ id: goal.id, record: false })}
      onRecord={() => setOpened({ id: goal.id, record: true })}
      onClose={() => void navigate(`/goals/${goal.id}?tab=closing`)}
      onError={setFailure}
    />
  );
  const plain = (items: readonly Goal[]) => [
    { key: 'all', items: items.map((goal) => card(goal, 3)) },
  ];

  let body;
  if (!user || (online && all.isPending))
    body = (
      <SkeletonRegion label={t('loading')}>
        <HabitCardSkeleton />
      </SkeletonRegion>
    );
  else if (!all.data)
    body = online ? (
      <Banner
        tone="error"
        title={t('failed')}
        dismissLabel={t('dismiss')}
        action={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            onClick={() => void all.refetch()}
          >
            {t('retry')}
          </Button>
        }
      >
        {describeError(all.error)}
      </Banner>
    ) : null;
  else
    body = (
      <Stack gap={6}>
        {view === 'now' && due.length > 0 ? (
          <TodaySection
            id="goalsDue"
            title={t('toClose')}
            progress={t('count', { count: due.length })}
            groups={plain(due)}
          />
        ) : null}
        {shown.length > 0 ? (
          <GoalList
            // Another tab or another address starts with its own filters.
            key={`${view} ${params.toString()}`}
            goals={shown}
            view={view}
            today={today}
            asked={asked}
            render={card}
          />
        ) : (
          <EmptyState
            illustration={view === 'past' ? 'empty-archive' : 'empty-dashboard'}
            title={t(`empty.${view}.title`)}
            action={view === 'past' ? null : createButton}
          >
            {t(`empty.${view}.body`)}
          </EmptyState>
        )}
        {view === 'now' && quarters.length > 0 ? (
          <TodaySection
            id="goalsQuarter"
            title={t('quarters')}
            progress={t('count', { count: quarters.length })}
            groups={plain(quarters)}
          />
        ) : null}
      </Stack>
    );

  return (
    <MainPage
      title={t('title')}
      description={t('description')}
      actions={
        <>
          {all.data ? (
            <GoalsMenu
              view={view}
              counts={{
                now: inView('now').length,
                next: inView('next').length,
                past: inView('past').length,
              }}
              onView={go}
            />
          ) : null}
          {offered ? null : createButton}
        </>
      }
    >
      <Stack gap={5}>
        {!online ? (
          <Banner tone="info" title={t('title')} dismissLabel={t('dismiss')} action={null}>
            {t('offline')}
          </Banner>
        ) : null}
        {failure ? (
          <Banner
            tone="error"
            title={t('archived.restoreFailed')}
            dismissLabel={t('dismiss')}
            onDismiss={() => setFailure(undefined)}
            action={null}
          >
            {failure}
          </Banner>
        ) : null}
        {locked.map((lock) => (
          <Banner
            key={lock.horizon}
            tone="warning"
            title={t('locked.title')}
            dismissLabel={t('dismiss')}
            action={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={ShoppingBag}
                onClick={() => void navigate('/shop')}
              >
                {t('locked.shop')}
              </Button>
            }
          >
            {t('locked.body', { horizon: t(`horizonGoal.${lock.horizon}`), price: lock.price })}
          </Banner>
        ))}
        <Tabs
          aria-label={t('tabs')}
          invalidLabel={t('tabsInvalid')}
          value={view}
          onValueChange={(value) => go(value as GoalView)}
          items={GOAL_VIEWS.map((item) => ({
            value: item,
            label: t(`views.${item}`),
            panel: item === view ? body : null,
          }))}
        />
      </Stack>
      {opened ? (
        <GoalSummaryDialog
          goalId={opened.id}
          record={opened.record}
          onClose={() => setOpened(undefined)}
        />
      ) : null}
    </MainPage>
  );
}
