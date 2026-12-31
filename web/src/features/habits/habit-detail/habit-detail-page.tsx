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
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { HabitActions } from '@/features/habits/habit-detail/habit-actions';
import { HabitHistory } from '@/features/habits/habit-detail/habit-history';
import { HabitSummary } from '@/features/habits/habit-detail/habit-summary';
import { useGoals, useLabels } from '@/features/habits/habit-form/use-habit-form-data';
import { branchesOf } from '@/features/habits/habit-list/habit-groups';
import { HabitPlan } from '@/features/habits/habit-plan/habit-plan';
import { HabitSessionPlans } from '@/features/habits/habit-plan/habit-session-plans';
import { useHabit } from '@/features/habits/use-habits';
import { isApiError } from '@/shared/api/problem';
import { useOnline } from '@/shared/hooks/use-online';
import { todayIn } from '@/shared/lib/dates';

const TABS = ['summary', 'history', 'plan'] as const;
type Tab = (typeof TABS)[number];

function nameIn(item: { name_es: string | null; name_en: string | null }, locale: string): string {
  const english = locale.startsWith('en');
  return (english ? item.name_en : item.name_es) ?? item.name_es ?? item.name_en ?? '';
}

/** `/habits/:id` (flow 07, step 2): where the habit sits, its rules, results and logs, and its menu. */
export function HabitDetailPage() {
  const { t, i18n } = useTranslation(['habitDetail', 'categories']);
  const locale = i18n.language;
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const habit = useHabit(id);
  const tree = useLifeTree();
  const labels = useLabels();
  const goals = useGoals();
  const me = useMe();
  const online = useOnline();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>(searchParams.get('tab') === 'plan' ? 'plan' : 'summary');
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
  const goal = goals.data?.find((item) => item.id === data.goal);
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
        {goal ? (
          <Banner
            tone="info"
            title={t('page.goal', { goal: goal.title })}
            dismissLabel={t('page.dismiss')}
            action={null}
          >
            {t('page.goalBody')}
          </Banner>
        ) : null}
        <Tabs
          aria-label={t('page.tabs')}
          invalidLabel={t('page.tabsInvalid')}
          value={tab}
          onValueChange={(value) => setTab(TABS.find((item) => item === value) ?? 'summary')}
          items={[
            {
              value: 'summary',
              label: t('page.summary'),
              panel:
                tab === 'summary' ? (
                  <HabitSummary habit={data} today={today} onError={setFailure} />
                ) : null,
            },
            {
              value: 'history',
              label: t('history.title'),
              panel: tab === 'history' ? <HabitHistory habit={data} today={today} /> : null,
            },
            ...(data.link_type === 'calendar'
              ? [
                  {
                    value: 'plan',
                    label: t('plan.tab'),
                    panel:
                      tab === 'plan' ? (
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
                      ) : null,
                  },
                ]
              : []),
          ]}
        />
      </Stack>
    </PageTemplate>
  );
}
