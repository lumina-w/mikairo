import {
  Banner,
  Button,
  EmptyState,
  GoalPaceRow,
  HabitCardSkeleton,
  Link,
  PeriodNavigator,
  type PeriodNavigatorCurrentProps,
  SkeletonRegion,
  Stack,
  StatusPill,
  Tabs,
  Text,
} from '@mikairo/ui';
import { Clock, Plus, RefreshCw, ShoppingBag } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { MainPage } from '@/app/layout/main-page';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { Link as RouterLink, Navigate, useNavigate, useSearchParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { ArchivedGoals } from '@/features/goals/archived-goals';
import {
  childHorizonOf,
  creatablePeriods,
  type GoalHorizon,
  isHorizon,
  HORIZONS,
  periodEndOf,
  periodStartOf,
  shiftPeriod,
} from '@/features/goals/goal-periods';
import { MAX_SUBGOALS } from '@/features/goals/goal-draft';
import { type Goal, useGoalLocks, usePeriodGoals } from '@/features/goals/use-goals';
import { describeError } from '@/shared/api/describe-error';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useOnline } from '@/shared/hooks/use-online';
import { formatLocalDate, isLocalDate, todayIn, type WeekStartDay } from '@/shared/lib/dates';

const shortDate = { day: 'numeric', month: 'short' } as const;

/** One goal of the period with its pace, its sub-goals and what can be added under it. */
function GoalBlock({
  goal,
  today,
  weekStartDay,
}: {
  goal: Goal;
  today: string;
  weekStartDay: WeekStartDay;
}) {
  const { t, i18n } = useTranslation('goals');
  const openForm = useOpenForm();
  const child = childHorizonOf(goal.horizon);
  const open = goal.status === 'active' && goal.period_end >= today;
  const pace = (
    title: string,
    item: Pick<Goal, 'id' | 'progress_pct' | 'expected_pct' | 'status'>,
    divider = false,
  ) => (
    <GoalPaceRow
      key={item.id}
      divider={divider}
      title={title}
      horizonLabel={t(`horizonGoal.${goal.horizon}`)}
      progress={item.progress_pct}
      expected={item.expected_pct}
      status={item.status}
      statusLabel={t(`status.${item.status}`)}
      labels={{ progress: t('pace.progress'), expected: t('pace.expected') }}
      progressText={(progress, expected) => t('pace.text', { progress, expected })}
      locale={i18n.language}
    />
  );
  const childStart = child
    ? [creatablePeriods(child, today, weekStartDay)[0], goal.period_start].sort().at(-1)
    : undefined;
  const toClose = goal.status === 'active' && today > goal.deadline;
  return (
    <Stack gap={3}>
      {toClose ? (
        <Stack direction="horizontal">
          <StatusPill icon={Clock} tone="warning">
            {t('toClose')}
          </StatusPill>
        </Stack>
      ) : null}
      {pace(goal.title, goal)}
      {goal.subgoals.length > 0 ? (
        <Stack gap={2}>
          <Text as="h3" variant="label" tone="muted">
            {t('subgoals')}
          </Text>
          {goal.subgoals.map((sub, index) => pace(sub.title, sub, index > 0))}
        </Stack>
      ) : null}
      <Stack direction="horizontal" gap={2} wrap align="center">
        <Link
          asChild
          variant="standalone"
          aria-label={t('actions.openNamed', { goal: goal.title })}
        >
          <RouterLink to={`/goals/${goal.id}`}>{t('actions.open')}</RouterLink>
        </Link>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => openForm(`/goals/${goal.id}/edit`)}
        >
          {t('actions.edit')}
        </Button>
        {open ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={Plus}
            {...blockedBy(
              goal.subgoals.length >= MAX_SUBGOALS ? t('actions.subgoalLimit') : undefined,
            )}
            onClick={() => openForm(`/goals/new?subgoal_of_id=${goal.id}`)}
          >
            {t('actions.addSubgoal')}
          </Button>
        ) : null}
        {open && child && childStart && childStart <= goal.period_end ? (
          <Button
            type="button"
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={() =>
              openForm(
                `/goals/new?horizon=${child}&period_start=${childStart}&parent_id=${goal.id}`,
              )
            }
          >
            {t(`actions.addChild.${goal.horizon}`)}
          </Button>
        ) : null}
      </Stack>
    </Stack>
  );
}

/** One horizon's tab: its period navigator, the lock, and the period's goal or the way to create one. */
function HorizonPanel({
  horizon,
  periodStart,
  today,
  weekStartDay,
  onPeriod,
}: {
  horizon: GoalHorizon;
  periodStart: string;
  today: string;
  weekStartDay: WeekStartDay;
  onPeriod: (start: string) => void;
}) {
  const { t, i18n } = useTranslation('goals');
  const navigate = useNavigate();
  const openForm = useOpenForm();
  const online = useOnline();
  const goals = usePeriodGoals(horizon, periodStart, online);
  const locks = useGoalLocks(online);
  const [current, next] = creatablePeriods(horizon, today, weekStartDay);
  const lock = locks.data?.find((item) => item.horizon === horizon);
  const end = periodEndOf(horizon, periodStart);
  const range = t('period.range', {
    start: formatLocalDate(periodStart, i18n.language, shortDate),
    end: formatLocalDate(end, i18n.language, shortDate),
  });
  const creatable = periodStart === current || periodStart === next;
  const blocked = lock
    ? t('locked.reason')
    : !creatable
      ? periodStart < current
        ? t('empty.past')
        : t('period.tooFar')
      : !online
        ? t('offline')
        : undefined;
  const create = () => openForm(`/goals/new?horizon=${horizon}&period_start=${periodStart}`);
  const currentProps: PeriodNavigatorCurrentProps =
    periodStart === current
      ? {}
      : { currentLabel: t('period.current'), onCurrent: () => onPeriod(current) };

  let body;
  if (!online) body = null;
  else if (goals.isError)
    body = (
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
            onClick={() => void goals.refetch()}
          >
            {t('retry')}
          </Button>
        }
      >
        {describeError(goals.error)}
      </Banner>
    );
  else if (goals.isPending)
    body = (
      <SkeletonRegion label={t('loading')}>
        <HabitCardSkeleton />
      </SkeletonRegion>
    );
  else if (goals.data.length === 0)
    body = (
      <EmptyState
        illustration="empty-dashboard"
        title={t('empty.title')}
        action={
          <Button type="button" icon={Plus} onClick={create} {...blockedBy(blocked)}>
            {t('new')}
          </Button>
        }
      >
        {t('empty.body')}
      </EmptyState>
    );
  else
    body = (
      <Stack gap={6}>
        {goals.data.map((goal) => (
          <GoalBlock key={goal.id} goal={goal} today={today} weekStartDay={weekStartDay} />
        ))}
      </Stack>
    );

  return (
    <Stack gap={5}>
      <PeriodNavigator
        aria-label={t('period.label')}
        label={range}
        previousLabel={t('period.previous')}
        nextLabel={t('period.next')}
        onPrevious={() => onPeriod(shiftPeriod(horizon, periodStart, -1))}
        onNext={() => onPeriod(shiftPeriod(horizon, periodStart, 1))}
        {...currentProps}
      />
      {!online ? (
        <Banner tone="info" title={t('title')} dismissLabel={t('dismiss')} action={null}>
          {t('offline')}
        </Banner>
      ) : null}
      {lock ? (
        <Banner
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
          {t('locked.body', { price: lock.price })}
        </Banner>
      ) : null}
      {body}
    </Stack>
  );
}

/**
 * `/goals`: a tab per horizon, the quarter first, and the archived goals (`?view=archived`). A
 * horizon has a period navigator (flow 13); each period
 * shows its goal with its pace and sub-goals, or the way to create one. Goals need the network
 * (R30).
 */
export function GoalsPage() {
  const { t } = useTranslation(['goals', 'common']);
  const openForm = useOpenForm();
  const me = useMe();
  const [params, setParams] = useSearchParams();
  const online = useOnline();
  const user = me.data;
  const today = todayIn(user?.timezone ?? 'UTC');
  const weekStartDay = (user?.week_start_day ?? 0) as WeekStartDay;
  const archived = params.get('view') === 'archived';
  const requested = params.get('horizon');
  const horizon: GoalHorizon = isHorizon(requested) ? requested : 'quarterly';
  const asked = params.get('period');
  const periodStart =
    asked && isLocalDate(asked)
      ? periodStartOf(horizon, asked, weekStartDay)
      : periodStartOf(horizon, today, weekStartDay);
  const goals = usePeriodGoals(horizon, periodStart, online && !archived && Boolean(user));
  // The empty period offers the same button, so the title line leaves it out.
  const offered = !archived && online && goals.data?.length === 0;
  // The vision of a year lived here before it was a module (flow 26).
  const year = params.get('year');
  if (year) return <Navigate to={`/vision?year=${encodeURIComponent(year)}`} replace />;
  if (!user)
    return (
      <MainPage title={t('title')} description={t('description')}>
        <SkeletonRegion label={t('loading')}>
          <HabitCardSkeleton />
        </SkeletonRegion>
      </MainPage>
    );
  const go = (next: GoalHorizon, start?: string) =>
    setParams(start ? { horizon: next, period: start } : { horizon: next }, { replace: true });

  return (
    <MainPage
      title={t('title')}
      description={t('description')}
      actions={
        offered ? undefined : (
          <Button
            type="button"
            icon={Plus}
            onClick={() => openForm(`/goals/new?horizon=${horizon}&period_start=${periodStart}`)}
          >
            {t('new')}
          </Button>
        )
      }
    >
      <Tabs
        aria-label={t('tabs')}
        invalidLabel={t('tabsInvalid')}
        value={archived ? 'archived' : horizon}
        onValueChange={(value) => {
          if (value === 'archived') setParams({ view: 'archived' }, { replace: true });
          else go(value as GoalHorizon);
        }}
        items={[
          ...HORIZONS.map((item) => ({
            value: item,
            label: t(`horizon.${item}`),
            panel:
              item === horizon && !archived ? (
                <HorizonPanel
                  horizon={item}
                  periodStart={periodStart}
                  today={today}
                  weekStartDay={weekStartDay}
                  onPeriod={(start) => go(item, start)}
                />
              ) : null,
          })),
          {
            value: 'archived',
            label: t('archived.tab'),
            panel: archived ? <ArchivedGoals online={online} /> : null,
          },
        ]}
      />
    </MainPage>
  );
}
