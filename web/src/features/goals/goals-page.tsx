import {
  Banner,
  Button,
  EmptyState,
  HabitCardSkeleton,
  SkeletonRegion,
  Stack,
  Tabs,
  TabsActions,
} from '@mikairo/ui';
import { Plus, RefreshCw, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { MainPage } from '@/app/layout/main-page';
import { useMe } from '@/features/account/use-me';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { GoalCard } from '@/features/goals/goal-card';
import {
  GOAL_HORIZONS,
  inClosingWindow,
  MAX_GOALS_PER_PERIOD,
  periodStartOf,
} from '@/features/goals/goal-periods';
import { GoalHistory } from '@/features/goals/goal-history';
import { GoalSections, type RenderGoal } from '@/features/goals/goal-sections';
import { goalViewOf } from '@/features/goals/goal-standing';
import { GoalSummaryDialog } from '@/features/goals/goal-summary-dialog';
import { GoalsPeriodNavigator } from '@/features/goals/goals-period-navigator';
import {
  GOAL_TABS,
  goalsViewOf,
  type GoalTab,
  horizonOf,
  rememberGoalTab,
  viewHolds,
} from '@/features/goals/goals-view';
import { useAllGoals, useGoalLocks } from '@/features/goals/use-goals';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import type { ChosenValues } from '@/features/today/organize/organize';
import { TodaySectionMenu, TodaySections } from '@/features/today/today-section-menu';
import { describeError } from '@/shared/api/describe-error';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useOnline } from '@/shared/hooks/use-online';
import { deviceTimeZone, type LocalDate, todayIn, weekRuleOf } from '@/shared/lib/dates';

/**
 * `/goals` (flow 13): the goals of a week, those of a month with its weeks and the closed ones, in
 * the tabs Week, Month and History (`?view=`, `?period_start=`), with the ones to close on top of
 * the current period. A quarter is an objective of the vision (R34). A goal opens its summary over
 * the page. Goals need the network (R30).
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
  const tree = useLifeTree();
  const [opened, setOpened] = useState<{ id: string; record: boolean }>();
  const [failure, setFailure] = useState<string>();
  const user = me.data;
  const today = todayIn(user?.timezone ?? deviceTimeZone());

  // The vision of a year lived here before it was a module (flow 26).
  const year = params.get('year');
  if (year) return <Navigate to={`/vision?year=${encodeURIComponent(year)}`} replace />;

  const weekRule = weekRuleOf(user);
  const { tab, start } = goalsViewOf(params, today, weekRule);
  const horizon = horizonOf(tab);
  const current = periodStartOf(horizon, today, weekRule);
  const history = tab === 'past';
  /** A goal is created for the current period or the next one (flow 13, decision 1). */
  const creatable = !history && start >= current;
  const search = start === current ? `view=${tab}` : `view=${tab}&period_start=${start}`;
  const goTo = (next: GoalTab) => {
    rememberGoalTab(next);
    setParams({ view: next }, { replace: true });
  };
  /** Another period of the same tab, which keeps its filters. */
  const show = (next: LocalDate) => {
    const moved = new URLSearchParams(params);
    moved.set('view', tab);
    if (next === current) moved.delete('period_start');
    else moved.set('period_start', next);
    setParams(moved, { replace: true });
  };
  const asked: ChosenValues = {
    area: params.getAll('area'),
    category: params.getAll('category'),
    period: GOAL_HORIZONS.filter((item) => item === params.get('horizon')),
  };

  const goals = (all.data ?? []).filter((goal) => goal.horizon !== 'quarterly');
  const shown = goals.filter((goal) =>
    history
      ? goalViewOf(goal, today) === 'past'
      : viewHolds({ tab, start }, goal.horizon, goal.period_start),
  );
  // A week is of the month it starts in, as in the tab Month.
  const monthGoals =
    tab === 'week'
      ? goals.filter(
          (goal) =>
            goal.horizon === 'monthly' &&
            viewHolds({ tab: 'month', start }, goal.horizon, goal.period_start),
        )
      : [];
  // What has to be closed is of an earlier period most times, so it shows in the current one.
  const due =
    !history && start === current ? goals.filter((goal) => inClosingWindow(goal, today)) : [];
  const empty = shown.length === 0 && due.length === 0;
  const full =
    creatable && shown.filter((goal) => goal.horizon === horizon).length >= MAX_GOALS_PER_PERIOD;
  const locked = GOAL_HORIZONS.flatMap(
    (item) => locks.data?.filter((lock) => lock.horizon === item) ?? [],
  );

  const create = () =>
    openForm(`/goals/new?horizon=${horizon}${creatable ? `&period_start=${start}` : ''}`);
  const createButton = (
    <Button
      type="button"
      icon={Plus}
      onClick={create}
      {...blockedBy(!online ? t('offline') : full ? t(`full.${horizon}`) : undefined)}
    >
      {t('new')}
    </Button>
  );
  // The empty tab offers the same button, so the title line leaves it out.
  const offered = online && Boolean(all.data) && empty && creatable;
  const emptyText = history || creatable ? tab : 'before';
  const emptyState = (
    <EmptyState
      illustration={creatable ? 'empty-dashboard' : 'empty-archive'}
      title={t(`empty.${emptyText}.title`)}
      action={creatable ? createButton : null}
    >
      {t(`empty.${emptyText}.body`)}
    </EmptyState>
  );

  const card: RenderGoal = (goal, look, headingLevel) => (
    <GoalCard
      key={goal.id}
      goal={goal}
      parentTitle={goal.parent_title ?? undefined}
      today={today}
      online={online}
      look={look}
      headingLevel={headingLevel}
      onOpen={() => setOpened({ id: goal.id, record: false })}
      onRecord={() => setOpened({ id: goal.id, record: true })}
      onClose={() => void navigate(`/goals/${goal.id}?tab=closing`)}
      onError={setFailure}
    />
  );

  let body;
  // The goals wait for the areas: grouping them later would move them under the person's hands.
  if (!user || (online && (all.isPending || tree.isPending)))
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
  else if (tab === 'past')
    body = empty ? (
      emptyState
    ) : (
      <GoalHistory
        // The address of the archived goals starts on them.
        key={params.get('view')}
        goals={shown}
        initial={params.get('view') === 'archived' ? 'archived' : undefined}
        onOpen={(goal) => setOpened({ id: goal.id, record: false })}
      />
    );
  else
    body = (
      <>
        <TabsActions>
          <GoalsPeriodNavigator horizon={horizon} start={start} today={today} onStart={show} />
        </TabsActions>
        <GoalSections
          // Another tab starts again; another period keeps the filters.
          key={tab}
          tab={tab}
          start={start}
          goals={shown}
          monthGoals={monthGoals}
          due={due}
          today={today}
          asked={asked}
          search={search}
          empty={emptyState}
          render={card}
        />
      </>
    );

  return (
    <MainPage
      title={t('title')}
      description={t('description')}
      sectionMenu={<TodaySectionMenu />}
      actions={offered ? null : createButton}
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
            title={t('locked.title', { goals: t(`locked.goals.${lock.horizon}`) })}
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
          value={tab}
          onValueChange={(value) => goTo(value as GoalTab)}
          items={GOAL_TABS.map((item) => ({
            value: item,
            label: t(`views.${item}`),
            panel: item === tab ? body : null,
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
