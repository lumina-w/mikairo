import {
  Banner,
  Button,
  EmptyState,
  FilterSheet,
  type FilterSheetValue,
  HabitCardSkeleton,
  ObjectiveCard,
  PeriodNavigator,
  type PeriodNavigatorCurrentProps,
  SkeletonRegion,
  Stack,
  Text,
  VisionCover,
} from '@mikairo/ui';
import { Pencil, Plus, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { OBJECTIVE_TYPES, PRIORITIES } from '@/features/vision/objective-draft';
import type { Objective, useVision, Vision } from '@/features/vision/use-vision';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { periodOf, periodsOf } from '@/features/vision/vision-periods';
import { describeError } from '@/shared/api/describe-error';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import type { LocalDate } from '@/shared/lib/dates';

const STATUSES = ['active', 'achieved', 'dropped'] as const;
/** The board starts with what is still going; the rest waits under the filter. */
const DEFAULT_FILTERS: FilterSheetValue = { status: ['active'] };

const daysUntil = (date: LocalDate, today: LocalDate) =>
  Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);

function matches(objective: Objective, filters: FilterSheetValue): boolean {
  const passes = (id: string, values: readonly string[]) => {
    const chosen = filters[id] ?? [];
    return chosen.length === 0 || values.some((value) => chosen.includes(value));
  };
  return (
    passes('status', [objective.status]) &&
    passes('area', [objective.area]) &&
    passes('type', [objective.type]) &&
    passes(
      'quarter',
      objective.checkpoints
        .filter(({ span }) => span === 'quarter')
        .map((checkpoint) => periodOf(checkpoint)?.key ?? ''),
    )
  );
}

/** The cover and the objectives of a year, from what matters most to what matters least. */
function Board({
  vision,
  today,
  editable,
  online,
}: {
  vision: Vision;
  today: LocalDate;
  editable: boolean;
  online: boolean;
}) {
  const { t } = useTranslation('vision');
  const openForm = useOpenForm();
  const { areas, areaOf } = useVisionAreas();
  const text = useVisionText();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [filtering, setFiltering] = useState(false);
  const { year } = vision;
  const starts = daysUntil(`${year}-01-01`, today);
  const left = daysUntil(`${year + 1}-01-01`, today);
  const shown = vision.objectives
    .filter((objective) => matches(objective, filters))
    .sort((a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority));
  // The status the board starts with is not a filter the person added.
  const chosen = Object.values(filters)
    .flat()
    .filter((value) => value !== 'active').length;

  return (
    <Stack gap={5}>
      <VisionCover
        title={t('cover.title', { year })}
        {...(vision.phrase ? { phrase: vision.phrase } : {})}
        {...(vision.cover_url ? { image: vision.cover_url } : {})}
        {...(starts > 0
          ? { detail: t('cover.startsIn', { count: starts }) }
          : left > 0
            ? { detail: t('cover.daysLeft', { count: left }) }
            : {})}
        progress={vision.progress_pct}
        progressLabel={t('cover.progressLabel')}
        progressText={t('cover.progress', { progress: text.percent(vision.progress_pct) })}
        actions={
          editable ? (
            <Stack direction="horizontal">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={Pencil}
                {...blockedBy(online ? undefined : t('offlineReason'))}
                onClick={() => openForm(`/goals/vision/edit?year=${year}`)}
              >
                {t('cover.edit')}
              </Button>
            </Stack>
          ) : undefined
        }
      />
      {vision.objectives.length === 0 ? (
        <EmptyState
          illustration="empty-dashboard"
          title={t('board.emptyTitle')}
          action={
            editable ? (
              <Button
                type="button"
                icon={Plus}
                {...blockedBy(online ? undefined : t('offlineReason'))}
                onClick={() => openForm(`/goals/vision/objectives/new?year=${year}`)}
              >
                {t('board.add')}
              </Button>
            ) : null
          }
        >
          {t('board.emptyBody')}
        </EmptyState>
      ) : (
        <>
          <Stack direction="horizontal" justify="between" align="center" gap={3} wrap>
            <Text as="p" tone="muted">
              {t('board.count', { count: shown.length })}
            </Text>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={SlidersHorizontal}
              onClick={() => setFiltering(true)}
            >
              {chosen ? t('filters.openCount', { count: chosen }) : t('filters.open')}
            </Button>
          </Stack>
          {shown.length === 0 ? <Text tone="muted">{t('board.noneMatches')}</Text> : null}
          <Stack as="ul" columns={2} gap={4} aria-label={t('board.list')}>
            {shown.map((objective) => {
              const figure = text.figure(objective);
              const [image] = objective.images;
              return (
                <ObjectiveCard
                  key={objective.id}
                  as="li"
                  headingLevel={3}
                  area={areaOf(objective.area)}
                  title={objective.title}
                  link={<Link to={`/goals/vision/objectives/${objective.id}`} />}
                  priority={objective.priority}
                  {...(image ? { image: image.url } : {})}
                  {...(figure ? { figure } : {})}
                  progress={objective.progress_pct}
                  expected={objective.expected_pct}
                  progressText={text.pace(objective)}
                  status={objective.status}
                  statusLabel={t(`status.${objective.status}`)}
                />
              );
            })}
          </Stack>
        </>
      )}
      <FilterSheet
        key={filtering ? 'open' : 'closed'}
        open={filtering}
        title={t('filters.title')}
        applyLabel={t('filters.apply')}
        clearLabel={t('filters.clear')}
        closeLabel={t('filters.close')}
        defaultValue={filters}
        onClose={() => setFiltering(false)}
        onApply={(value) => {
          setFilters(value);
          setFiltering(false);
        }}
        filters={[
          {
            id: 'status',
            label: t('filters.status'),
            allLabel: t('filters.all'),
            options: STATUSES.map((value) => ({ value, label: t(`status.${value}`) })),
          },
          {
            id: 'area',
            label: t('filters.area'),
            allLabel: t('filters.all'),
            options: areas.map(({ key, name, color }) => ({ value: key, label: name, color })),
          },
          {
            id: 'type',
            label: t('filters.type'),
            allLabel: t('filters.all'),
            options: OBJECTIVE_TYPES.map((value) => ({ value, label: t(`type.${value}`) })),
          },
          {
            id: 'quarter',
            label: t('filters.quarter'),
            allLabel: t('filters.all'),
            options: periodsOf(year)
              .filter(({ span }) => span === 'quarter')
              .map((period) => ({ value: period.key, label: text.periodName(period) })),
          },
        ]}
      />
    </Stack>
  );
}

/**
 * The Vision tab of Goals (flow 21): the board of a year, or the way to start it. A vision is
 * planned for the current year or the next one (R32); it opens offline, read only.
 */
export function VisionPanel({
  year,
  vision,
  today,
  online,
  onYear,
}: {
  year: number;
  vision: ReturnType<typeof useVision>;
  today: LocalDate;
  online: boolean;
  onYear: (year: number) => void;
}) {
  const { t } = useTranslation('vision');
  const openForm = useOpenForm();
  const current = Number(today.slice(0, 4));
  const plannable = year === current || year === current + 1;
  const backToCurrent: PeriodNavigatorCurrentProps =
    year === current ? {} : { currentLabel: t('year.current'), onCurrent: () => onYear(current) };

  let body;
  if (vision.data)
    body = (
      <Board key={year} vision={vision.data} today={today} editable={plannable} online={online} />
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
            onClick={() => openForm(`/goals/vision/edit?year=${year}`)}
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
      {body}
    </Stack>
  );
}
