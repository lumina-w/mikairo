import {
  Banner,
  Breadcrumb,
  type BreadcrumbItem,
  Button,
  HabitCardSkeleton,
  PageTemplate,
  SkeletonRegion,
  Stack,
  Tabs,
} from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { RefreshCw } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, useParams, useSearchParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { GoalActions } from '@/features/goals/goal-actions';
import { GoalClosing } from '@/features/goals/goal-closing';
import { GoalHabits } from '@/features/goals/goal-habits';
import { GoalMetrics } from '@/features/goals/goal-metrics';
import { inClosingWindow } from '@/features/goals/goal-periods';
import { GoalPlan } from '@/features/goals/goal-plan';
import { archivableHabits } from '@/features/goals/goal-standing';
import { GoalSummary } from '@/features/goals/goal-summary';
import { useGoalLinks } from '@/features/goals/use-goal-links';
import { useGoalTrail } from '@/features/goals/use-goal-places';
import { useGoal } from '@/features/goals/use-goals';
import { describeError } from '@/shared/api/describe-error';
import { useOnline } from '@/shared/hooks/use-online';
import { formatLocalDate, todayIn, weekRuleOf, weekStartDayOn } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

const TABS = ['summary', 'metrics', 'habits', 'plan', 'closing'] as const;
type Tab = (typeof TABS)[number];
const shortDate = { day: 'numeric', month: 'short' } as const;

function isTab(value: string | null): value is Tab {
  return TABS.some((tab) => tab === value);
}

/**
 * `/goals/:id` (flow 14): Summary, Metrics (values and their history), Habits, Plan and Closing (how
 * it would end, its result and what comes next), with what can be done now in the title line. Its
 * links open the summary of what they name over the page. Goals need the network (R30).
 */
export function GoalDetailPage() {
  // The texts of the summaries and the sheets it opens too, so opening one never blanks the page.
  const { t, i18n } = useTranslation([
    'goals',
    'categories',
    'common',
    'habitDetail',
    'habitForm',
    'habitList',
    'onboarding',
    'routines',
    'tasks',
    'today',
    'vision',
  ]);
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const me = useMe();
  const online = useOnline();
  const goal = useGoal(id);
  const trailOf = useGoalTrail();
  const links = useGoalLinks();
  // A week hangs from a month and a month from a quarter, so there are two goals above at most.
  const parent = useGoal(goal.data?.parent ?? undefined);
  const grandparent = useGoal(parent.data?.parent ?? undefined);
  const habits = useLiveQuery(() => db.habits.toArray(), []);
  const [chosen, setChosen] = useState<string[]>([]);
  const [problem, setProblem] = useState<string>();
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
    ...trailOf(data, today).map(({ label, to }) => ({ label, link: <RouterLink to={to} /> })),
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
    summary: () => <GoalSummary goal={data} above={ancestors} today={today} links={links} />,
    metrics: () => (
      <GoalMetrics
        goal={data}
        today={today}
        weekStartDay={weekStartDayOn(today, weekRule)}
        online={online}
        habitTitles={titles}
        links={links}
      />
    ),
    habits: () => <GoalHabits goal={data} habits={habits} links={links} />,
    plan: () => (
      <GoalPlan
        goal={data}
        habits={calendarHabits}
        today={today}
        timeZone={user.timezone}
        weekRule={weekRule}
        online={online}
        links={links}
      />
    ),
    closing: () => (
      <GoalClosing
        goal={data}
        today={today}
        online={online}
        habitTitles={titles}
        chosen={chosen}
        onChoose={setChosen}
      />
    ),
  };

  return (
    <PageTemplate
      title={data.title}
      sectionMenuLabel={t('common:actions.goToSection')}
      documentTitle={t('common:pageTitle', { page: data.title })}
      description={t('detail.period', { horizon: t(`horizonGoal.${data.horizon}`), range })}
      wrapActions
      actions={
        <GoalActions
          // Another goal starts with nothing open.
          key={data.id}
          goal={data}
          today={today}
          weekRule={weekRule}
          online={online}
          archiveHabits={chosen}
          onChooseHabits={
            tab !== 'closing' && archivableHabits(data).length > 0
              ? () => setParams({ tab: 'closing' }, { replace: true })
              : undefined
          }
          onError={setProblem}
        />
      }
      breadcrumb={<Breadcrumb label={t('detail.breadcrumb')} items={crumbs} />}
    >
      <Stack gap={5}>
        {!online ? (
          <Banner tone="info" title={t('title')} dismissLabel={t('dismiss')} action={null}>
            {t('offline')}
          </Banner>
        ) : null}
        {problem ? (
          <Banner
            tone="error"
            title={t('form.failedTitle')}
            dismissLabel={t('dismiss')}
            onDismiss={() => setProblem(undefined)}
            action={null}
          >
            {problem}
          </Banner>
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
      {links.summary}
    </PageTemplate>
  );
}
