import {
  Banner,
  Button,
  EmptyState,
  HabitCardSkeleton,
  SkeletonRegion,
  Stack,
  Tabs,
} from '@mikairo/ui';
import { Plus, RefreshCw } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { MainPage } from '@/app/layout/main-page';
import { useMe } from '@/features/account/use-me';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import type { OpenedObjective } from '@/features/vision/objective-link';
import { ObjectiveSummaryDialog } from '@/features/vision/objective-summary-dialog';
import { useVision, useVisionOverview } from '@/features/vision/use-vision';
import { VisionBoard } from '@/features/vision/vision-board';
import {
  DEFAULT_FILTERS,
  isVisionView,
  PENDING,
  type VisionFilters,
  type VisionView,
} from '@/features/vision/filter-matches';
import { YearCover, YearOverview } from '@/features/vision/vision-overview';
import { VisionNotices } from '@/features/vision/vision-notices';
import { VisionPlanView } from '@/features/vision/vision-plan';
import { quarterNumber } from '@/features/vision/vision-periods';
import { VisionYearMenu } from '@/features/vision/vision-year-menu';
import { VisionYearView } from '@/features/vision/vision-year';
import { rememberVisionView, storedVisionView } from '@/features/vision/vision-view';
import { describeError } from '@/shared/api/describe-error';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useOnline } from '@/shared/hooks/use-online';
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion';
import { type LocalDate, todayIn, type WeekRule, weekRuleOf } from '@/shared/lib/dates';

/** What a year has: how it goes and its three views, or the way to start it. */
function VisionYear({
  year,
  vision,
  today,
  weekRule,
  online,
  view,
  onView,
  onBoard,
  onPlan,
  quarter,
  onQuarter,
}: {
  year: number;
  vision: ReturnType<typeof useVision>;
  today: LocalDate;
  weekRule: WeekRule;
  online: boolean;
  view: VisionView;
  onView: (view: VisionView) => void;
  /** Shows the board without making it the view this device opens. */
  onBoard: () => void;
  /** Shows a quarter, also without making it the view this device opens. */
  onPlan: (quarter: number) => void;
  quarter: number;
  onQuarter: (quarter: number) => void;
}) {
  const [params] = useSearchParams();
  // A life area of another page opens the board on its objectives.
  const [filters, setFilters] = useState<VisionFilters>(() => {
    const area = params.getAll('area');
    return area.length > 0 ? { area } : DEFAULT_FILTERS;
  });
  // What needs a decision belongs to one year; the other filters stay.
  const [filteredYear, setFilteredYear] = useState(year);
  if (year !== filteredYear) {
    setFilteredYear(year);
    setFilters((value) => ({
      ...value,
      pace: (value.pace ?? []).filter((item) => item !== PENDING),
    }));
  }
  const [opened, setOpened] = useState<OpenedObjective>();
  const { t } = useTranslation('vision');
  const openForm = useOpenForm();
  const reducedMotion = useReducedMotion();
  const viewsId = useId();
  const overview = useVisionOverview(year, online && Boolean(vision.data?.objectives.length));
  const current = Number(today.slice(0, 4));
  const attention = new Set(overview.data?.attention.map(({ objective }) => objective));
  // The views may be far below what was pressed, so they come into view with the focus.
  const showViews = () => {
    const views = document.getElementById(viewsId);
    views?.focus({ preventScroll: true });
    views?.scrollIntoView({
      block: 'start',
      behavior: reducedMotion ? 'instant' : 'smooth',
    });
  };
  const showOnBoard = (next: VisionFilters) => {
    setFilters(next);
    onBoard();
    showViews();
  };
  const plannable = year === current || year === current + 1;

  let body;
  const cover = vision.data ? (
    <YearCover vision={vision.data} today={today} editable={plannable} online={online} />
  ) : null;
  if (vision.data?.objectives.length === 0)
    body = (
      <>
        {cover}
        <EmptyState
          illustration="empty-dashboard"
          title={t('board.emptyTitle')}
          action={
            plannable ? (
              <Button
                type="button"
                icon={Plus}
                {...blockedBy(online ? undefined : t('offlineReason'))}
                onClick={() => openForm(`/vision/objectives/new?year=${year}`)}
              >
                {t('board.add')}
              </Button>
            ) : null
          }
        >
          {t('board.emptyBody')}
        </EmptyState>
      </>
    );
  else if (vision.data)
    body = (
      <>
        {cover}
        {overview.data ? (
          <YearOverview
            overview={overview.data}
            vision={vision.data}
            today={today}
            editable={plannable}
            online={online}
            onFilter={showOnBoard}
            onOpen={setOpened}
            onPlan={(next) => {
              onPlan(next);
              showViews();
            }}
          />
        ) : overview.error && online ? (
          <Banner
            tone="error"
            title={t('overview.failed')}
            dismissLabel={t('dismiss')}
            action={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={RefreshCw}
                onClick={() => void overview.refetch()}
              >
                {t('retry')}
              </Button>
            }
          >
            {describeError(overview.error)}
          </Banner>
        ) : null}
        <Stack id={viewsId} tabIndex={-1}>
          <Tabs
            aria-label={t('views.label')}
            invalidLabel={t('views.invalid')}
            value={view}
            onValueChange={(value) => onView(isVisionView(value) ? value : 'board')}
            items={[
              {
                value: 'board',
                label: t('views.board'),
                panel:
                  view === 'board' ? (
                    <VisionBoard
                      vision={vision.data}
                      attention={attention}
                      editable={plannable}
                      today={today}
                      online={online}
                      filters={filters}
                      onFilters={setFilters}
                      onOpen={setOpened}
                    />
                  ) : null,
              },
              {
                value: 'year',
                label: t('views.year'),
                panel:
                  view === 'year' ? (
                    <VisionYearView
                      vision={vision.data}
                      areas={overview.data?.areas}
                      editable={plannable && online}
                      today={today}
                      filters={filters}
                      onFilters={setFilters}
                      onOpen={setOpened}
                    />
                  ) : null,
              },
              {
                value: 'plan',
                label: t('views.plan'),
                panel:
                  view === 'plan' ? (
                    <VisionPlanView
                      year={year}
                      quarter={quarter}
                      onQuarter={onQuarter}
                      today={today}
                      weekRule={weekRule}
                      online={online}
                      filters={filters}
                      onFilters={setFilters}
                      onOpen={setOpened}
                    />
                  ) : null,
              },
            ]}
          />
        </Stack>
      </>
    );
  else if (vision.data === null)
    body = (
      <EmptyState
        illustration="empty-dashboard"
        title={t('empty.title', { year })}
        action={
          <Button
            type="button"
            icon={Plus}
            onClick={() => openForm(`/vision/edit?year=${year}`)}
            {...blockedBy(!plannable ? t('empty.past') : online ? undefined : t('offlineReason'))}
          >
            {t('empty.create')}
          </Button>
        }
      >
        {t('empty.body')}
      </EmptyState>
    );
  else if (vision.error)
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
            onClick={() => void vision.refetch()}
          >
            {t('retry')}
          </Button>
        }
      >
        {describeError(vision.error)}
      </Banner>
    );
  else
    body = (
      <SkeletonRegion label={t('loading')}>
        <HabitCardSkeleton />
      </SkeletonRegion>
    );

  return (
    <Stack gap={5}>
      {!online ? (
        <Banner tone="info" title={t('title')} dismissLabel={t('dismiss')} action={null}>
          {t('offline')}
        </Banner>
      ) : null}
      <VisionNotices today={today} online={online} />
      {body}
      {opened ? (
        <ObjectiveSummaryDialog
          objectiveId={opened.id}
          title={opened.title}
          editable={plannable}
          onClose={() => setOpened(undefined)}
        />
      ) : null}
    </Stack>
  );
}

/**
 * The year on screen: the one of the address or the current one. In December, someone with no
 * vision for the year that ends starts at the next one.
 */
function useVisionYear(asked: string | null, today: string, online: boolean) {
  const current = Number(today.slice(0, 4));
  const requested = asked && /^\d{4}$/.test(asked) ? Math.min(Number(asked), current + 1) : null;
  const thisYear = useVision(requested ? 0 : current, today, online);
  const ending = today.slice(5, 7) === '12' && thisYear.data === null;
  const year = requested ?? (ending ? current + 1 : current);
  return { year, vision: useVision(year, today, online), current };
}

/** The quarter of the plan: the one asked for, the current one or the nearest of another year. */
function quarterOf(asked: string | null, year: number, today: LocalDate): number {
  if (asked && /^[1-4]$/.test(asked)) return Number(asked);
  const current = Number(today.slice(0, 4));
  if (year !== current) return year > current ? 1 : 4;
  return quarterNumber(today);
}

/**
 * `/vision` (flows 21, 26 and 28): the cover of a year and how it goes, over its three views: the
 * board of its objectives, the year by quarters and the plan of one quarter. A vision is planned
 * for the current year or the next one (R32); it opens offline, read only.
 */
export function VisionPage() {
  // The summaries use the others: loaded late, they would blank the page as one opens.
  const { t } = useTranslation([
    'vision',
    'common',
    'goals',
    'habitDetail',
    'habitForm',
    'habitList',
    'onboarding',
    'savings',
    'today',
  ]);
  const openForm = useOpenForm();
  const me = useMe();
  const [params, setParams] = useSearchParams();
  const online = useOnline();
  const user = me.data;
  const today = todayIn(user?.timezone ?? 'UTC');
  const board = useVisionYear(params.get('year'), today, online && Boolean(user));
  const asked = params.get('view');
  const view: VisionView = isVisionView(asked) ? asked : storedVisionView();
  const quarter = quarterOf(params.get('quarter'), board.year, today);
  if (!user)
    return (
      <MainPage title={t('title')} description={t('description')}>
        <SkeletonRegion label={t('loading')}>
          <HabitCardSkeleton />
        </SkeletonRegion>
      </MainPage>
    );
  const go = (next: { year?: number; view?: VisionView; quarter?: number }) => {
    const to = new URLSearchParams({ year: String(next.year ?? board.year) });
    const shown = next.view ?? view;
    to.set('view', shown);
    // Another year starts at its own quarter.
    if (shown === 'plan' && !next.year) to.set('quarter', String(next.quarter ?? quarter));
    setParams(to, { replace: true });
  };

  return (
    <MainPage
      title={t('title')}
      description={t('description')}
      wrapActions
      actions={
        <>
          <VisionYearMenu
            year={board.year}
            current={board.current}
            online={online}
            onYear={(year) => go({ year })}
          />
          {/* An empty board offers the same button, and a past year takes no more objectives. */}
          {online && board.vision.data?.objectives.length && board.year >= board.current ? (
            <Button
              type="button"
              icon={Plus}
              onClick={() => openForm(`/vision/objectives/new?year=${board.year}`)}
            >
              {t('board.add')}
            </Button>
          ) : null}
        </>
      }
    >
      <VisionYear
        year={board.year}
        vision={board.vision}
        today={today}
        weekRule={weekRuleOf(user)}
        online={online}
        view={view}
        onView={(next) => {
          rememberVisionView(next);
          go({ view: next });
        }}
        onBoard={() => go({ view: 'board' })}
        onPlan={(next) => go({ view: 'plan', quarter: next })}
        quarter={quarter}
        onQuarter={(next) => go({ quarter: next })}
      />
    </MainPage>
  );
}
