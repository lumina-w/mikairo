import {
  Banner,
  Button,
  Disclosure,
  HabitCardSkeleton,
  ObjectivePlanCard,
  type ObjectivePlanCardGroup,
  PeriodNavigator,
  type PeriodNavigatorCurrentProps,
  SkeletonRegion,
  Stack,
  TabsActions,
  Text,
} from '@mikairo/ui';
import { Flag, Plus, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { quarterClosesOn, quarterCreatable } from '@/features/goals/goal-periods';
import { QuarterObjectives } from '@/features/goals/quarter-objectives';
import { useQuarterObjectives } from '@/features/goals/use-quarter-objectives';
import { PRIORITIES } from '@/features/vision/objective-draft';
import {
  ObjectiveLink,
  type OpenedObjective,
  type PlanItem,
} from '@/features/vision/objective-link';
import { usePlanGroups } from '@/features/vision/plan-groups';
import { needsLook, type PlanEntry } from '@/features/vision/plan-summary';
import { useVisionPlan } from '@/features/vision/use-vision-plan';
import { isOpen } from '@/features/vision/objective-status';
import { matchesPlan, type VisionFilters } from '@/features/vision/filter-matches';
import { VisionFilterBar } from '@/features/vision/vision-filters';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { daysIn, quarterNumber } from '@/features/vision/vision-periods';
import { usePlanItem } from '@/features/vision/use-plan-item';
import { describeError } from '@/shared/api/describe-error';
import type { FormDialogState } from '@/shared/hooks/use-form-dialog';
import { formatLocalDate, type LocalDate, type WeekRule } from '@/shared/lib/dates';

/** What needs a look first, then by priority and by deadline (flow 26, decision 8). */
const byUrgency = (a: PlanEntry, b: PlanEntry) =>
  Number(needsLook(b)) - Number(needsLook(a)) ||
  PRIORITIES.indexOf(a.objective.priority) - PRIORITIES.indexOf(b.objective.priority) ||
  a.objective.deadline.localeCompare(b.objective.deadline);

/**
 * The groups of a card, with the way to add a checkpoint while the quarter can still take one and to
 * make one an objective of the quarter, ahead of it and while there is room (R34).
 */
function useEntryGroups(
  quarterEnd: LocalDate | undefined,
  today: LocalDate,
  room: boolean,
  onOpen: (item: PlanItem) => void,
) {
  const { t } = useTranslation(['vision', 'goals']);
  const { pathname, search } = useLocation();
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

  const lineGroup = (entry: PlanEntry, line: PlanEntry['checkpoints'][number]) => {
    const group = checkpointGroup(entry, line, onOpen);
    const { checkpoint, goal } = line;
    if (
      !room ||
      goal ||
      checkpoint.span !== 'quarter' ||
      !quarterCreatable(checkpoint.period_start, today) ||
      !isOpen(entry.objective.status)
    )
      return group;
    const form: FormDialogState = {
      form: `/goals/new?horizon=quarterly&objective=${entry.objective.id}&checkpoint=${checkpoint.id}`,
      pushed: true,
    };
    return {
      ...group,
      lines: [
        ...group.lines,
        {
          id: 'make',
          icon: Flag,
          label: t('goals:quarter.make'),
          // With this line the group is not empty, so it says itself that nothing is planned.
          detail: group.lines.length > 0 ? t('goals:quarter.makeHint') : t('plan.nothing'),
          link: <Link to={{ pathname, search }} state={form} />,
        },
      ],
    };
  };

  return (entry: PlanEntry, without: boolean) => [
    ...entry.checkpoints.map((line) => lineGroup(entry, line)),
    ...savingsGroup(entry),
    ...(without ? addGroup(entry) : []),
  ];
}

/** The dates of a quarter, how long it has left and until when it takes objectives. */
function QuarterTime({
  start,
  end,
  today,
}: {
  start: LocalDate;
  end: LocalDate;
  today: LocalDate;
}) {
  const { t, i18n } = useTranslation('vision');
  const day = (date: LocalDate) =>
    formatLocalDate(date, i18n.language, { day: 'numeric', month: 'long' });
  const when =
    today > end
      ? t('plan.time.ended')
      : today < start
        ? t('plan.time.starts', { count: daysIn(today, start) - 1 })
        : t('plan.time.left', { count: daysIn(today, end) });
  return (
    <Stack gap={1}>
      <Text as="p">{t('plan.time.range', { from: day(start), to: day(end), when })}</Text>
      {quarterCreatable(start, today) ? (
        <Text as="p" variant="bodySm" tone="muted">
          {t('plan.time.create', { date: day(quarterClosesOn(start)) })}
        </Text>
      ) : null}
    </Stack>
  );
}

/**
 * The plan of a quarter (flow 26): its objectives, up to three (R34), and then what each objective
 * of the year has in it, from what needs a look to what can wait. The title opens the summary of the
 * objective and each line, its plan.
 */
export function VisionPlanView({
  year,
  quarter,
  onQuarter,
  today,
  weekRule,
  online,
  filters,
  onFilters,
  onOpen,
}: {
  year: number;
  quarter: number;
  onQuarter: (quarter: number) => void;
  today: LocalDate;
  weekRule: WeekRule;
  online: boolean;
  filters: VisionFilters;
  onFilters: (filters: VisionFilters) => void;
  /** Shows the summary of an objective. */
  onOpen: (objective: OpenedObjective) => void;
}) {
  const { t, i18n } = useTranslation(['vision', 'goals']);
  const plan = useVisionPlan(year, quarter, today, weekRule, online);
  const { areaOf } = useVisionAreas();
  const text = useVisionText();
  const objectives = useQuarterObjectives(plan.data?.period_start, online);
  const { openItem, summary } = usePlanItem();
  const groupsOf = useEntryGroups(
    plan.data?.period_end,
    today,
    online && objectives.room > 0,
    openItem,
  );
  const current = quarterNumber(today);
  const backToCurrent: PeriodNavigatorCurrentProps =
    year === Number(today.slice(0, 4)) && quarter !== current
      ? { currentLabel: t('plan.current'), onCurrent: () => onQuarter(current) }
      : {};
  const matching = (plan.data?.objectives ?? [])
    .filter((entry) => matchesPlan(entry, filters))
    .sort(byUrgency);
  const without = matching.filter((entry) => entry.checkpoints.length === 0);
  // A checkpoint that became an objective of the quarter shows only above, with its late tasks.
  const above = new Set(objectives.goals?.map((goal) => goal.id));
  const lateTasks = new Map(
    (plan.data?.objectives ?? []).flatMap(({ checkpoints }) =>
      checkpoints.flatMap(({ goal, tasks }) => (goal ? [[goal.id, tasks.late] as const] : [])),
    ),
  );
  const planned = matching
    .filter((entry) => entry.checkpoints.length > 0)
    .map((entry) => ({
      ...entry,
      checkpoints: entry.checkpoints.filter(({ goal }) => !goal || !above.has(goal.id)),
    }))
    .filter((entry) => entry.checkpoints.length > 0 || entry.savings);
  const anyCheckpoint = matching.length > without.length;
  const cards = (entries: readonly PlanEntry[], label: string, missing = false) => (
    <Stack as="ul" columns={2} gap={4} aria-label={label}>
      {entries.map((entry) => (
        <ObjectivePlanCard
          key={entry.objective.id}
          as="li"
          area={areaOf(entry.objective.area)}
          title={entry.objective.title}
          link={<ObjectiveLink objective={entry.objective} onOpen={onOpen} />}
          progressText={text.pace({ ...entry.objective, expected_pct: entry.expected_pct })}
          groups={groupsOf(entry, missing)}
        />
      ))}
    </Stack>
  );

  let body;
  if (plan.data && !objectives.loading)
    body = (
      <>
        <QuarterTime start={plan.data.period_start} end={plan.data.period_end} today={today} />
        {objectives.goals ? (
          <QuarterObjectives
            goals={objectives.goals}
            periodStart={plan.data.period_start}
            today={today}
            online={online}
            lateTasks={lateTasks}
          />
        ) : null}
        <Stack as="section" gap={3} aria-labelledby="plan-others">
          <VisionFilterBar
            view="plan"
            year={year}
            count={planned.length}
            filters={filters}
            onFilters={onFilters}
            heading={
              <>
                <Text as="h2" id="plan-others" variant="heading3">
                  {t('goals:quarter.others')}
                </Text>
                <Text as="p" variant="bodySm" tone="muted">
                  {t('plan.othersHint')}
                </Text>
              </>
            }
          />
          {planned.length > 0 ? (
            cards(planned, t('plan.list'))
          ) : (
            <Text tone="muted">
              {matching.length === 0 && plan.data.objectives.length > 0
                ? t('board.noneMatches')
                : t(anyCheckpoint ? 'plan.allAbove' : 'plan.empty')}
            </Text>
          )}
        </Stack>
        {without.length > 0 ? (
          <Disclosure
            label={t('plan.withoutTitle')}
            count={without.length}
            locale={i18n.language}
            headingLevel={2}
          >
            {cards(without, t('plan.withoutTitle'), true)}
          </Disclosure>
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
      {/* Beside the tabs of the views, only while this one shows, as in Calendar. */}
      <TabsActions>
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
      </TabsActions>
      {body}
      {summary}
    </Stack>
  );
}
