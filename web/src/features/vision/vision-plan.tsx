import {
  Banner,
  Button,
  HabitCardSkeleton,
  PeriodNavigator,
  type PeriodNavigatorCurrentProps,
  SkeletonRegion,
  Stack,
  TabsActions,
  Text,
} from '@mikairo/ui';
import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { quarterClosesOn, quarterCreatable } from '@/features/goals/goal-periods';
import { useQuarterObjectives } from '@/features/goals/use-quarter-objectives';
import { matchesPlan, type VisionFilters } from '@/features/vision/filter-matches';
import { type MainObjectiveAlerts, MainObjectives } from '@/features/vision/main-objectives';
import type { OpenedObjective } from '@/features/vision/objective-link';
import { PlanLineDialog } from '@/features/vision/plan-line-dialog';
import { PlanList } from '@/features/vision/plan-list';
import { type PlanLine, planRows, type PlanRow } from '@/features/vision/plan-rows';
import { usePlanItem } from '@/features/vision/use-plan-item';
import { useVision } from '@/features/vision/use-vision';
import { useVisionPlan } from '@/features/vision/use-vision-plan';
import { useVisionText } from '@/features/vision/vision-format';
import { daysIn, quarterNumber } from '@/features/vision/vision-periods';
import { describeError } from '@/shared/api/describe-error';
import { formatLocalDate, type LocalDate, type WeekRule } from '@/shared/lib/dates';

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
 * A quarter of the vision (flow 26): its main objectives, up to three (R34), and then what each
 * objective of the year has in it, by area, from what needs a look to what can wait.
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
  const { t } = useTranslation('vision');
  const plan = useVisionPlan(year, quarter, today, weekRule, online);
  // The plan has the numbers; the whole objectives, their images, habits and opening days.
  const vision = useVision(year, today, online);
  const text = useVisionText();
  const main = useQuarterObjectives(plan.data?.period_start, online);
  const { openItem, summary } = usePlanItem();
  const [detail, setDetail] = useState<{ row: PlanRow; line: PlanLine }>();
  const current = quarterNumber(today);
  const backToCurrent: PeriodNavigatorCurrentProps =
    year === Number(today.slice(0, 4)) && quarter !== current
      ? { currentLabel: t('plan.current'), onCurrent: () => onQuarter(current) }
      : {};
  const objectives = vision.data?.objectives ?? [];
  const entries = plan.data?.objectives ?? [];
  const matching = entries.filter((entry) => matchesPlan(entry, filters));
  // A checkpoint that became a main objective shows only above, with what is late in it.
  const rows = planRows(matching, objectives, new Set(main.goals?.map((goal) => goal.id)));
  const alerts = new Map<string, MainObjectiveAlerts>();
  const shares = new Map<string, number>();
  for (const { checkpoints, savings } of entries)
    for (const { goal, tasks } of checkpoints)
      if (goal) {
        shares.set(goal.id, goal.progress_pct);
        alerts.set(goal.id, {
          tasks: tasks.late,
          savings: savings?.state === 'behind' || savings?.state === 'overdue',
        });
      }
  const shared = { today, online, goals: main.all ?? [], shares };

  let body;
  if (plan.data && !main.loading)
    body = (
      <>
        <QuarterTime start={plan.data.period_start} end={plan.data.period_end} today={today} />
        <MainObjectives
          year={year}
          quarter={quarter}
          periodStart={plan.data.period_start}
          main={main}
          objectives={objectives}
          today={today}
          online={online}
          alerts={alerts}
        />
        <PlanList
          year={year}
          quarter={quarter}
          rows={rows}
          view={{
            ...shared,
            room: main.goals ? main.room : undefined,
            onDetail: (row, line) => setDetail({ row, line }),
          }}
          filters={filters}
          onFilters={onFilters}
          onOpen={onOpen}
          empty={
            <Text tone="muted">
              {matching.length > 0
                ? t('plan.allAbove')
                : t(entries.length > 0 ? 'board.noneMatches' : 'plan.empty')}
            </Text>
          }
        />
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
      {detail ? (
        <PlanLineDialog
          {...detail}
          {...shared}
          onOpen={openItem}
          onClose={() => setDetail(undefined)}
        />
      ) : null}
      {summary}
    </Stack>
  );
}
