import {
  Banner,
  Button,
  HabitCardSkeleton,
  ObjectivePlanCard,
  type ObjectivePlanCardGroup,
  PeriodNavigator,
  type PeriodNavigatorCurrentProps,
  SkeletonRegion,
  Stack,
  Text,
} from '@mikairo/ui';
import { Plus, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { PRIORITIES } from '@/features/vision/objective-draft';
import { usePlanGroups } from '@/features/vision/plan-groups';
import { needsLook, type PlanEntry } from '@/features/vision/plan-summary';
import { useVisionPlan } from '@/features/vision/use-vision-plan';
import { matchesPlan, type VisionFilters } from '@/features/vision/filter-matches';
import { VisionFilterBar } from '@/features/vision/vision-filters';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { quarterNumber } from '@/features/vision/vision-periods';
import { describeError } from '@/shared/api/describe-error';
import type { LocalDate, WeekStartDay } from '@/shared/lib/dates';
import { isOpen } from '@/features/vision/objective-status';

/** What needs a look first, then by priority and by deadline (flow 26, decision 8). */
const byUrgency = (a: PlanEntry, b: PlanEntry) =>
  Number(needsLook(b)) - Number(needsLook(a)) ||
  PRIORITIES.indexOf(a.objective.priority) - PRIORITIES.indexOf(b.objective.priority) ||
  a.objective.deadline.localeCompare(b.objective.deadline);

/** The groups of a card, with the way to add a checkpoint while the quarter can still take one. */
function useEntryGroups(quarterEnd: LocalDate | undefined, today: LocalDate) {
  const { t } = useTranslation('vision');
  const { checkpointGroup, savingsGroup } = usePlanGroups();
  const addGroup = ({ objective }: PlanEntry): ObjectivePlanCardGroup[] =>
    isOpen(objective.status) && quarterEnd && quarterEnd >= today
      ? [
          {
            id: 'add',
            lines: [
              {
                id: 'add',
                icon: Plus,
                label: t('plan.add'),
                detail: t('plan.addHint'),
                link: <Link to={`/vision/objectives/${objective.id}#objective-checkpoints`} />,
              },
            ],
          },
        ]
      : [];

  return (entry: PlanEntry) => [
    ...entry.checkpoints.map((line) => checkpointGroup(entry, line)),
    ...savingsGroup(entry),
    ...(entry.checkpoints.length === 0 ? addGroup(entry) : []),
  ];
}

/**
 * The plan of a quarter (flow 26): what each objective has in it, from what needs a look to what
 * can wait. It only reads; each line opens the page of that plan.
 */
export function VisionPlanView({
  year,
  quarter,
  onQuarter,
  today,
  weekStartDay,
  online,
  filters,
  onFilters,
}: {
  year: number;
  quarter: number;
  onQuarter: (quarter: number) => void;
  today: LocalDate;
  weekStartDay: WeekStartDay;
  online: boolean;
  filters: VisionFilters;
  onFilters: (filters: VisionFilters) => void;
}) {
  const { t } = useTranslation('vision');
  const plan = useVisionPlan(year, quarter, today, weekStartDay, online);
  const { areaOf } = useVisionAreas();
  const text = useVisionText();
  const groupsOf = useEntryGroups(plan.data?.period_end, today);
  const current = quarterNumber(today);
  const backToCurrent: PeriodNavigatorCurrentProps =
    year === Number(today.slice(0, 4)) && quarter !== current
      ? { currentLabel: t('plan.current'), onCurrent: () => onQuarter(current) }
      : {};
  const shown = (plan.data?.objectives ?? [])
    .filter((entry) => matchesPlan(entry, filters))
    .sort(byUrgency);
  const planned = shown.filter((entry) => entry.checkpoints.length > 0);
  const without = shown.filter((entry) => entry.checkpoints.length === 0);
  const cards = (entries: readonly PlanEntry[], label: string) => (
    <Stack as="ul" columns={2} gap={4} aria-label={label}>
      {entries.map((entry) => (
        <ObjectivePlanCard
          key={entry.objective.id}
          as="li"
          area={areaOf(entry.objective.area)}
          title={entry.objective.title}
          link={<Link to={`/vision/objectives/${entry.objective.id}`} />}
          progressText={text.pace({ ...entry.objective, expected_pct: entry.expected_pct })}
          groups={groupsOf(entry)}
        />
      ))}
    </Stack>
  );

  let body;
  if (plan.data)
    body = (
      <>
        <VisionFilterBar
          view="plan"
          year={year}
          count={shown.length}
          filters={filters}
          onFilters={onFilters}
        />
        {shown.length === 0 && plan.data.objectives.length > 0 ? (
          <Text tone="muted">{t('board.noneMatches')}</Text>
        ) : planned.length === 0 ? (
          <Text tone="muted">{t('plan.empty')}</Text>
        ) : (
          cards(planned, t('plan.list'))
        )}
        {without.length > 0 ? (
          <Stack as="section" gap={3} aria-labelledby="plan-without">
            <Text as="h2" id="plan-without" variant="heading3">
              {t('plan.withoutTitle')}
            </Text>
            {cards(without, t('plan.withoutTitle'))}
          </Stack>
        ) : null}
      </>
    );
  else if (plan.error)
    body = (
      <Banner
        tone="error"
        title={t('plan.failed')}
        dismissLabel={t('dismiss')}
        action={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            onClick={() => void plan.refetch()}
          >
            {t('retry')}
          </Button>
        }
      >
        {describeError(plan.error)}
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
        aria-label={t('plan.quarter')}
        label={text.periodName({ span: 'quarter', number: quarter })}
        previousLabel={t('plan.previous')}
        nextLabel={t('plan.next')}
        onPrevious={() => onQuarter(quarter - 1)}
        onNext={() => onQuarter(quarter + 1)}
        {...(quarter === 1 ? { previousDisabledReason: t('plan.firstQuarter') } : {})}
        {...(quarter === 4 ? { nextDisabledReason: t('plan.lastQuarter') } : {})}
        {...backToCurrent}
      />
      {body}
    </Stack>
  );
}
