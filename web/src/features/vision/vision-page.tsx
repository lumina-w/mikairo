import {
  Banner,
  Button,
  EmptyState,
  HabitCardSkeleton,
  PeriodNavigator,
  type PeriodNavigatorCurrentProps,
  SkeletonRegion,
  Stack,
  Tabs,
} from '@mikairo/ui';
import { Plus, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { MainPage } from '@/app/layout/main-page';
import { useMe } from '@/features/account/use-me';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { ReviewBanner } from '@/features/vision/review-banner';
import { useVision } from '@/features/vision/use-vision';
import { VisionBoard } from '@/features/vision/vision-board';
import {
  DEFAULT_FILTERS,
  type VisionFilters,
  type VisionView,
} from '@/features/vision/filter-matches';
import { VisionPlanView } from '@/features/vision/vision-plan';
import { quarterNumber } from '@/features/vision/vision-periods';
import { rememberVisionView, storedVisionView } from '@/features/vision/vision-view';
import { describeError } from '@/shared/api/describe-error';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useOnline } from '@/shared/hooks/use-online';
import { type LocalDate, todayIn, type WeekStartDay } from '@/shared/lib/dates';

/** What a year has: its two views, or the way to start it. */
function VisionYear({
  year,
  vision,
  today,
  weekStartDay,
  online,
  onYear,
  view,
  onView,
  quarter,
  onQuarter,
}: {
  year: number;
  vision: ReturnType<typeof useVision>;
  today: LocalDate;
  weekStartDay: WeekStartDay;
  online: boolean;
  onYear: (year: number) => void;
  view: VisionView;
  onView: (view: VisionView) => void;
  quarter: number;
  onQuarter: (quarter: number) => void;
}) {
  const [filters, setFilters] = useState<VisionFilters>(DEFAULT_FILTERS);
  const { t } = useTranslation('vision');
  const openForm = useOpenForm();
  const current = Number(today.slice(0, 4));
  const plannable = year === current || year === current + 1;
  const backToCurrent: PeriodNavigatorCurrentProps =
    year === current ? {} : { currentLabel: t('year.current'), onCurrent: () => onYear(current) };

  let body;
  if (vision.data)
    body = (
      <Tabs
        aria-label={t('views.label')}
        invalidLabel={t('views.invalid')}
        value={view}
        onValueChange={(value) => onView(value === 'plan' ? 'plan' : 'board')}
        items={[
          {
            value: 'board',
            label: t('views.board'),
            panel:
              view === 'board' ? (
                <VisionBoard
                  vision={vision.data}
                  today={today}
                  editable={plannable}
                  online={online}
                  filters={filters}
                  onFilters={setFilters}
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
                  weekStartDay={weekStartDay}
                  online={online}
                  filters={filters}
                  onFilters={setFilters}
                />
              ) : null,
          },
        ]}
      />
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
      <PeriodNavigator
        aria-label={t('year.label')}
        label={String(year)}
        previousLabel={t('year.previous')}
        nextLabel={t('year.next')}
        onPrevious={() => onYear(year - 1)}
        onNext={() => onYear(year + 1)}
        {...(year > current ? { nextDisabledReason: t('year.tooFar') } : {})}
        {...backToCurrent}
      />
      {!online ? (
        <Banner tone="info" title={t('title')} dismissLabel={t('dismiss')} action={null}>
          {t('offline')}
        </Banner>
      ) : null}
      <ReviewBanner online={online} />
      {body}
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
 * `/vision` (flows 21 and 26): the vision of a year as a board, with its cover and its objectives,
 * or as the plan of a quarter. A vision is planned for the current year or the next one (R32); it
 * opens offline, read only.
 */
export function VisionPage() {
  const { t } = useTranslation(['vision', 'common']);
  const openForm = useOpenForm();
  const me = useMe();
  const [params, setParams] = useSearchParams();
  const online = useOnline();
  const user = me.data;
  const today = todayIn(user?.timezone ?? 'UTC');
  const board = useVisionYear(params.get('year'), today, online && Boolean(user));
  const asked = params.get('view');
  const view: VisionView = asked === 'plan' || asked === 'board' ? asked : storedVisionView();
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
      actions={
        // An empty board offers the same button, and a past year takes no more objectives.
        online && board.vision.data?.objectives.length && board.year >= board.current ? (
          <Button
            type="button"
            icon={Plus}
            onClick={() => openForm(`/vision/objectives/new?year=${board.year}`)}
          >
            {t('board.add')}
          </Button>
        ) : undefined
      }
    >
      <VisionYear
        year={board.year}
        vision={board.vision}
        today={today}
        weekStartDay={user.week_start_day as WeekStartDay}
        online={online}
        onYear={(year) => go({ year })}
        view={view}
        onView={(next) => {
          rememberVisionView(next);
          go({ view: next });
        }}
        quarter={quarter}
        onQuarter={(next) => go({ quarter: next })}
      />
    </MainPage>
  );
}
