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
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { useGoalLinks } from '@/features/goals/use-goal-links';
import { HabitActions } from '@/features/habits/habit-detail/habit-actions';
import { HabitHistory } from '@/features/habits/habit-detail/habit-history';
import { HabitProgress } from '@/features/habits/habit-detail/habit-progress';
import { HabitSummary } from '@/features/habits/habit-detail/habit-summary';
import { useLabels } from '@/features/habits/habit-form/use-habit-form-data';
import { branchesOf, nameIn } from '@/features/habits/habit-list/habit-groups';
import { HabitPlan } from '@/features/habits/habit-plan/habit-plan';
import { HabitSessionPlans } from '@/features/habits/habit-plan/habit-session-plans';
import { useHabit } from '@/features/habits/use-habits';
import { isApiError } from '@/shared/api/problem';
import { useOnline } from '@/shared/hooks/use-online';
import { todayIn } from '@/shared/lib/dates';

const TABS = ['summary', 'progress', 'history', 'plan'] as const;
type Tab = (typeof TABS)[number];

/** The texts of the summaries it opens too, so opening one never blanks the page. */
const TEXTS = [
  'habitDetail',
  'categories',
  'common',
  'goals',
  'habitForm',
  'habitList',
  'onboarding',
  'routines',
  'tasks',
  'today',
  'vision',
];

/**
 * `/habits/:id` (flow 07, step 2): Summary, Progress, History and, for a calendar habit, Plan, with
 * its menu. The goal and the objective of the summary open theirs over the page.
 */
export function HabitDetailPage() {
  const { t, i18n } = useTranslation(TEXTS);
  const locale = i18n.language;
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const habit = useHabit(id);
  const tree = useLifeTree();
  const labels = useLabels();
  const me = useMe();
  const online = useOnline();
  const [params, setParams] = useSearchParams();
  const links = useGoalLinks();
  const [failure, setFailure] = useState<string | null>(null);
  const today = me.data ? todayIn(me.data.timezone) : '';

  const back = (
    <Button
      type="button"
      variant="secondary"
      icon={ArrowLeft}
      onClick={() => void navigate('/habits')}
    >
      {t('page.back')}
    </Button>
  );

  if (habit.isError)
    return (
      <PageTemplate title={t('page.notFoundTitle')}>
        <Banner
          tone="error"
          title={
            isApiError(habit.error) && habit.error.status === 404
              ? t('page.notFoundTitle')
              : t('page.failedTitle')
          }
          dismissLabel={t('page.dismiss')}
          action={
            isApiError(habit.error) && habit.error.status === 404 ? (
              back
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={RefreshCw}
                onClick={() => void habit.refetch()}
              >
                {t('page.retry')}
              </Button>
            )
          }
        >
          {isApiError(habit.error) && habit.error.status === 404
            ? t('page.notFound')
            : t('page.failed')}
        </Banner>
      </PageTemplate>
    );

  if (!habit.data || !today)
    return (
      <PageTemplate title={t('page.loading')}>
        <SkeletonRegion label={t('page.loading')}>
          <HabitCardSkeleton />
        </SkeletonRegion>
      </PageTemplate>
    );

  const data = habit.data;
  const branch = branchesOf(tree.data ?? []).get(data.subcategory);
  const label = labels.data?.find((item) => item.id === data.label);
  const tabs = TABS.filter((item) => item !== 'plan' || data.link_type === 'calendar');
  const tab = tabs.find((item) => item === params.get('tab')) ?? 'summary';
  const crumbs: BreadcrumbItem[] = [
    { label: t('categories:habits.title'), link: <Link to="/habits" /> },
    ...(branch
      ? [
          {
            label: nameIn(branch.area, locale),
            link: <Link to={`/habits?view=area&area=${branch.area.key}`} />,
          },
          {
            label: nameIn(branch.category, locale),
            link: <Link to={`/habits?area=${branch.area.key}&category=${branch.category.key}`} />,
          },
          {
            label: nameIn(branch.subcategory, locale),
            link: (
              <Link
                to={`/habits?area=${branch.area.key}&category=${branch.category.key}&subcategory=${data.subcategory}`}
              />
            ),
          },
        ]
      : []),
    ...(label ? [{ label: label.name, link: <Link to={`/labels/${label.id}`} /> }] : []),
    { label: data.title, link: <Link to={`/habits/${data.id}`} />, current: true },
  ];

  const names: Record<Tab, string> = {
    summary: t('page.summary'),
    progress: t('page.progress'),
    history: t('history.title'),
    plan: t('plan.tab'),
  };
  const panels: Record<Tab, () => ReactNode> = {
    summary: () => <HabitSummary habit={data} links={links} onError={setFailure} />,
    // A new key: the period and the page chosen belong to one habit.
    progress: () => <HabitProgress key={data.id} habit={data} today={today} />,
    history: () => <HabitHistory key={data.id} habit={data} today={today} />,
    plan: () => (
      <HabitPlan
        habitId={data.id}
        online={online}
        block={
          data.status === 'archived'
            ? { kind: 'archived', reason: t('plan.archived') }
            : online
              ? null
              : { kind: 'offline', reason: t('plan.offline') }
        }
        history={<HabitSessionPlans habitId={data.id} title={data.title} />}
      />
    ),
  };

  return (
    <PageTemplate
      title={data.title}
      sectionMenuLabel={t('common:actions.goToSection')}
      {...(data.description ? { description: data.description } : {})}
      actions={<HabitActions habit={data} onError={setFailure} />}
      breadcrumb={<Breadcrumb label={t('page.breadcrumb')} items={crumbs} />}
    >
      <Stack gap={6}>
        {failure ? (
          <Banner
            tone="error"
            title={t('page.actionFailed')}
            dismissLabel={t('page.dismiss')}
            onDismiss={() => setFailure(null)}
            action={null}
          >
            {failure}
          </Banner>
        ) : null}
        {data.status === 'archived' ? (
          <Banner
            tone="info"
            title={t('page.archivedTitle')}
            dismissLabel={t('page.dismiss')}
            action={null}
          >
            {t('page.archivedBody')}
          </Banner>
        ) : null}
        <Tabs
          aria-label={t('page.tabs')}
          invalidLabel={t('page.tabsInvalid')}
          value={tab}
          onValueChange={(value) => setParams({ tab: value }, { replace: true })}
          items={tabs.map((item) => ({
            value: item,
            label: names[item],
            panel: item === tab ? panels[item]() : null,
          }))}
        />
      </Stack>
      {links.summary}
    </PageTemplate>
  );
}
