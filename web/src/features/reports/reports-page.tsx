import {
  Banner,
  Button,
  EmptyState,
  Menu,
  PeriodNavigator,
  type PeriodNavigatorCurrentProps,
  Stack,
  Tabs,
  TabsActions,
} from '@mikairo/ui';
import { CalendarCheck, Check, RefreshCw } from 'lucide-react';
import { type Dispatch, type SetStateAction, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { MainPage } from '@/app/layout/main-page';
import { PageLoader } from '@/app/layout/page-loader';
import { useMe } from '@/features/account/use-me';
import { localizedName, useLifeTree } from '@/features/categories/use-life-tree';
import { useLabels } from '@/features/habits/habit-form/use-habit-form-data';
import { type NameOf, ReportBody } from '@/features/reports/report-body';
import { type ReportFilterChoice, useReportFilters } from '@/features/reports/report-filters';
import type { ReportOrganize } from '@/features/reports/report-organize';
import { quarterParts, reportStartOf, yearOf } from '@/features/reports/report-periods';
import { ReportProgress } from '@/features/reports/report-progress';
import { type ReportFilters } from '@/features/reports/r29-group';
import {
  offeredFilters,
  offeredValues,
  periodSteps,
  REPORT_SECTIONS,
  type ReportSection,
} from '@/features/reports/report-view';
import { useReportOrganize } from '@/features/reports/use-report-organize';
import {
  isReportHorizon,
  REPORT_HORIZONS,
  type Report,
  type ReportHorizon,
  useMarkReportRead,
  useReport,
  useReportList,
} from '@/features/reports/use-reports';
import { usePlanItem } from '@/features/vision/use-plan-item';
import { isApiError } from '@/shared/api/problem';
import { useOnline } from '@/shared/hooks/use-online';
import {
  formatLocalDate,
  todayIn,
  weekRuleOf,
  weekStartDayOn,
  weekInfo,
  weekRangeParts,
} from '@/shared/lib/dates';
import { capitalizeFirst } from '@/shared/lib/format';

/** Reports (flow 17): the parts of a stored report or of the live preview, and the menu of its horizon. */
export function ReportsPage() {
  const { t } = useTranslation('report');
  const navigate = useNavigate();
  const { search } = useLocation();
  const { horizon: rawHorizon, periodStart } = useParams();
  const [params, setParams] = useSearchParams();
  // Here, over the horizons and the parts, so changing either keeps them.
  const [filters, setFilters] = useState<ReportFilters>({});
  const [organize, setOrganize] = useReportOrganize();
  const [toggled, setToggled] = useState<ToggledAreas>({});
  if (rawHorizon !== undefined && !isReportHorizon(rawHorizon))
    return <Navigate to="/reports" replace />;
  const horizon: ReportHorizon = rawHorizon ?? 'week';
  const section: ReportSection =
    REPORT_SECTIONS.find((item) => item === params.get('section')) ?? 'summary';

  return (
    <MainPage
      title={t('title')}
      description={t('description')}
      actions={
        <ReportHorizonMenu
          horizon={horizon}
          onHorizon={(next) => void navigate(`/reports/${next}${search}`)}
        />
      }
    >
      <Tabs
        aria-label={t('sections.label')}
        invalidLabel={t('sections.invalid')}
        value={section}
        onValueChange={(value) =>
          setParams(value === 'summary' ? {} : { section: value }, { replace: true })
        }
        items={REPORT_SECTIONS.map((item) => ({
          value: item,
          label: t(`sections.${item}`),
          panel:
            item === section ? (
              <HorizonReports
                key={horizon}
                horizon={horizon}
                periodStart={periodStart ?? null}
                section={section}
                filters={filters}
                onFilters={setFilters}
                organize={organize}
                onOrganize={setOrganize}
                toggled={toggled}
                onToggled={setToggled}
              />
            ) : null,
        }))}
      />
    </MainPage>
  );
}

/** The groups of habits opened or closed by hand, by report. */
type ToggledAreas = Record<string, Record<string, boolean>>;

/** The horizon on screen and the menu that changes it. */
function ReportHorizonMenu({
  horizon,
  onHorizon,
}: {
  horizon: ReportHorizon;
  onHorizon: (horizon: ReportHorizon) => void;
}) {
  const { t } = useTranslation('report');
  const name = t(`horizon.${horizon}`);
  return (
    <Menu
      label={t('horizon.label')}
      items={REPORT_HORIZONS.map((item) => ({
        value: item,
        label: t(`horizon.${item}`),
        ...(item === horizon ? { icon: Check } : {}),
        onSelect: () => onHorizon(item),
      }))}
      trigger={
        <Button
          type="button"
          variant="secondary"
          menu
          aria-label={t('horizon.open', { horizon: name })}
        >
          {name}
        </Button>
      }
    />
  );
}

function HorizonReports({
  horizon,
  periodStart,
  section,
  filters,
  onFilters,
  organize,
  onOrganize,
  toggled,
  onToggled,
}: {
  horizon: ReportHorizon;
  periodStart: string | null;
  section: ReportSection;
  filters: ReportFilters;
  onFilters: (filters: ReportFilters) => void;
  organize: ReportOrganize;
  onOrganize: (organize: ReportOrganize) => void;
  toggled: ToggledAreas;
  onToggled: Dispatch<SetStateAction<ToggledAreas>>;
}) {
  const { t, i18n } = useTranslation(['report', 'common']);
  const locale = i18n.language;
  const navigate = useNavigate();
  const online = useOnline();
  const me = useMe();
  const list = useReportList(horizon);
  const tree = useLifeTree();
  const labels = useLabels();
  const { openItem, summary } = usePlanItem();
  const { search } = useLocation();

  const latest = list.data ? (list.data[0]?.period_start ?? 'current') : undefined;
  const selected = periodStart ?? (list.isError ? 'current' : latest);
  const report = useReport(horizon, selected === 'current' ? null : (selected ?? null), {
    enabled: selected !== undefined,
  });
  useMarkRead(report.data, online);

  const nameOf: NameOf = (kind, key) => {
    if (kind === 'goal')
      return (
        report.data?.payload.goals.find((goal) => goal.goal === key)?.title ?? t('filters.goal')
      );
    if (kind === 'label')
      return labels.data?.find((label) => label.id === key)?.name ?? t('filters.label');
    for (const area of tree.data ?? []) {
      if (kind === 'area' && area.key === key) return localizedName(area, locale);
      for (const category of area.categories) {
        if (kind === 'category' && category.key === key) return localizedName(category, locale);
        const sub = category.subcategories.find((item) => item.id === key);
        if (kind === 'subcategory' && sub)
          return localizedName({ name_es: sub.name_es ?? '', name_en: sub.name_en ?? '' }, locale);
      }
    }
    return t(`filters.${kind}`);
  };

  const habits = report.data?.payload.habits ?? [];
  // A value that is no option of this period, such as a goal of another month, filters nothing.
  const chosen = offeredFilters(habits, filters);
  const choicesOf = (value: ReportFilters): ReportFilterChoice[] => {
    const offered = offeredValues(habits, offeredFilters(habits, value));
    return [
      {
        key: 'polarity' as const,
        options: [
          { value: 'build', label: t('filters.build') },
          { value: 'quit', label: t('filters.quit') },
        ],
      },
      {
        key: 'result' as const,
        options: [
          { value: 'approved', label: t('filters.approved') },
          { value: 'failed', label: t('filters.failed') },
        ],
      },
      ...(['area', 'category', 'subcategory', 'goal', 'label'] as const).map((key) => ({
        key,
        options: offered[key].map((item) => ({
          value: item,
          label: nameOf(key, item),
        })),
      })),
    ].filter((choice) => choice.options.length > 0);
  };
  const filterTools = useReportFilters({
    choicesOf,
    value: chosen,
    onChange: onFilters,
    section,
    organize,
    onOrganize,
  });

  if (!me.data || selected === undefined) return <PageLoader />;
  const today = todayIn(me.data.timezone);
  const weekRule = weekRuleOf(me.data);
  const steps = periodSteps(list.data ?? []);
  const index = steps.findIndex((step) => step.periodStart === selected);
  const older = index === -1 ? [] : steps.slice(0, index);
  const newer = index === -1 ? [] : steps.slice(index + 1);
  const go = (start: string) => void navigate(`/reports/${horizon}/${start}${search}`);

  const startOf = (start: string) =>
    start === 'current' ? reportStartOf(horizon, today, weekRule) : start;
  const labelOf = (start: string) => {
    const first = startOf(start);
    if (horizon === 'week') {
      const week = weekInfo(first, weekRule);
      return t('period.week', { number: week.number, ...weekRangeParts(first, week.end, locale) });
    }
    if (horizon === 'month')
      return capitalizeFirst(
        formatLocalDate(first, locale, { month: 'long', year: 'numeric' }),
        locale,
      );
    return horizon === 'year' ? String(yearOf(first)) : t('period.quarter', quarterParts(first));
  };
  const current: PeriodNavigatorCurrentProps =
    selected === 'current'
      ? {}
      : { currentLabel: t('nav.current'), onCurrent: () => go('current') };

  const shownStart = startOf(selected);
  const shownWeek = weekInfo(shownStart, weekRule);
  const details = [
    ...(horizon === 'week'
      ? [t('common:header.weekRange', weekRangeParts(shownStart, shownWeek.end, locale))]
      : []),
    ...(selected === 'current' ? [t('nav.inProgress')] : []),
  ].join(' · ');

  const navigator = (
    <TabsActions {...(habits.length > 0 ? { end: filterTools.button } : {})}>
      <PeriodNavigator
        aria-label={t('nav.label')}
        label={
          horizon === 'week'
            ? t('common:header.week', { number: shownWeek.number })
            : labelOf(selected)
        }
        {...(details ? { description: capitalizeFirst(details, locale) } : {})}
        previousLabel={t('nav.previous')}
        nextLabel={t('nav.next')}
        onPrevious={() => {
          const target = older.at(-1);
          if (target) go(target.periodStart);
        }}
        onNext={() => {
          const target = newer[0];
          if (target) go(target.periodStart);
        }}
        previousDisabledReason={older.length ? undefined : t('nav.noOlder')}
        nextDisabledReason={newer.length ? undefined : t('nav.noNewer')}
        previousUnreadLabel={older.some((step) => step.unread) ? t('nav.unreadOlder') : undefined}
        nextUnreadLabel={newer.some((step) => step.unread) ? t('nav.unreadNewer') : undefined}
        {...current}
      />
    </TabsActions>
  );

  if (report.isPending)
    return (
      <Stack gap={4}>
        {navigator}
        <PageLoader />
      </Stack>
    );

  if (report.isError) {
    const goToday = (
      <Button type="button" icon={CalendarCheck} onClick={() => void navigate('/today')}>
        {t('state.goToday')}
      </Button>
    );
    const missing = isApiError(report.error) && report.error.status === 404;
    return (
      <Stack gap={4}>
        {navigator}
        {!online ? (
          <EmptyState
            illustration="offline"
            headingLevel={2}
            title={t('state.offlineMissingTitle')}
            action={goToday}
          >
            {t('state.offlineMissing')}
          </EmptyState>
        ) : missing ? (
          <EmptyState
            illustration="empty-dashboard"
            headingLevel={2}
            title={t('state.notFoundTitle')}
            action={goToday}
          >
            {t('state.notFound')}
          </EmptyState>
        ) : (
          <Banner
            tone="error"
            title={t('state.failedTitle')}
            action={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={RefreshCw}
                onClick={() => void report.refetch()}
              >
                {t('state.retry')}
              </Button>
            }
          >
            {t('state.failed')}
          </Banner>
        )}
      </Stack>
    );
  }

  const reportKey = `${horizon}:${report.data.period_start}`;

  return (
    <Stack gap={4}>
      {navigator}
      {habits.length > 0 ? filterTools.chips : null}
      {!online ? (
        <Banner tone="info" title={t('state.offlineTitle')} action={null}>
          {t('state.offlineCached')}
        </Banner>
      ) : null}
      <ReportBody
        // The page of the goals starts over with each report.
        key={report.data.period_start}
        report={report.data}
        reports={list.data ?? []}
        organize={organize}
        section={section}
        filters={chosen}
        progress={
          <ReportProgress
            report={report.data}
            reports={list.data ?? []}
            filters={chosen}
            labelOf={labelOf}
          />
        }
        onClearFilters={() => onFilters({})}
        toggledAreas={toggled[reportKey] ?? {}}
        onToggleAreas={(areas, open) =>
          onToggled((before) => ({
            ...before,
            [reportKey]: {
              ...before[reportKey],
              ...Object.fromEntries(areas.map((area) => [area, open])),
            },
          }))
        }
        onOpen={openItem}
        nameOf={nameOf}
        locale={locale}
        weekStartDay={weekStartDayOn(shownStart, weekRule)}
      />
      {summary}
    </Stack>
  );
}

/** Opening a stored report marks it read once (flow 17, journey 7); offline it waits for the network. */
function useMarkRead(report: Report | undefined, online: boolean) {
  const markRead = useMarkReportRead();
  const sent = useRef(new Set<string>());
  useEffect(() => {
    if (!report?.id || report.read_at !== null || !online) return;
    const key = `${report.horizon}:${report.period_start}`;
    if (sent.current.has(key)) return;
    sent.current.add(key);
    markRead.mutate(report, { onError: () => sent.current.delete(key) });
  }, [report, online, markRead]);
}
