import {
  BarList,
  type BarListLevel,
  type BarListTone,
  Button,
  Card,
  Disclosure,
  EmptyState,
  GroupedSection,
  type GroupedSectionGroup,
  HabitResultRow,
  type HabitResultRowProps,
  Heatmap,
  type HeatmapDay,
  ListRow,
  ListSection,
  PlanCountsRow,
  Stack,
  Text,
  TrendLine,
} from '@mikairo/ui';
import { FilterX } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router';
import { GROUP_MINIMUM } from '@/features/calendar/period-model';
import {
  filtered,
  groupOf,
  hasFilters,
  type ReportFilters,
  type ReportHabit,
} from '@/features/reports/r29-group';
import { GuideText, ReportBlock, ReportCard } from '@/features/reports/report-card';
import { ReportGoals } from '@/features/reports/report-goals';
import {
  habitsByPolarity,
  habitsByResult,
  neededOf,
  type ReportOrganize,
  resultKey,
  sortedHabits,
} from '@/features/reports/report-organize';
import { quarterParts, yearOf } from '@/features/reports/report-periods';
import { ReportSummary } from '@/features/reports/report-summary';
import { TimeCard, TimeTotals } from '@/features/reports/report-time';
import {
  type Branch,
  branchesByArea,
  type BranchKind,
  branchesOf,
  goalsOf,
  habitAreas,
  heatmapOf,
  type ReportSection,
} from '@/features/reports/report-view';
import { ReportVision } from '@/features/reports/report-vision';
import type { Report, ReportListItem } from '@/features/reports/use-reports';
import type { PlanItem } from '@/features/vision/objective-link';
import type { components } from '@/shared/api/schema.gen';
import { formatLocalDate, weekRangeParts } from '@/shared/lib/dates';
import { capitalizeFirst, formatPercent } from '@/shared/lib/format';
import { areaColor } from '@/shared/lib/life-areas';

type MeasureUnit = components['schemas']['MeasureUnit'];

/** With more habits than these, only the first group starts open. */
const OPEN_HABITS = 6;

const BRANCH_LEVEL: Record<BranchKind, BarListLevel> = { area: 0, category: 1, subcategory: 2 };
const RESULT_TONE: Record<NonNullable<Branch['result']> | 'pending', BarListTone> = {
  approved_target: 'achievement',
  approved: 'success',
  failed: 'danger',
  pending: 'warning',
};

export type NameOf = (
  kind: 'area' | 'category' | 'subcategory' | 'goal' | 'label',
  key: string,
) => string;

interface ReportBodyProps {
  report: Report;
  /** The stored reports of the horizon, to compare with the one before. */
  reports: readonly ReportListItem[];
  /** How each part is grouped and ordered, and how much of it shows. */
  organize: ReportOrganize;
  /** How the compliance changes over the periods, for the summary. */
  progress: ReactNode;
  /** The part of the report on screen; each one recomputes for the filters. */
  section: ReportSection;
  filters: ReportFilters;
  onClearFilters: () => void;
  /** The groups of habits the person opened or closed in this report. */
  toggledAreas: Record<string, boolean>;
  onToggleAreas: (areas: readonly string[], open: boolean) => void;
  /** Opens the summary of a habit or a goal over the page. */
  onOpen: (item: PlanItem) => void;
  nameOf: NameOf;
  locale: string;
  /** Contract numbering, 0 = Monday (R12). */
  weekStartDay: number;
}

/** One section of a report for the chosen filters (flow 17): summary, habits, areas or time. */
export function ReportBody({
  report,
  reports,
  organize,
  progress,
  section,
  filters,
  onClearFilters,
  toggledAreas,
  onToggleAreas,
  onOpen,
  nameOf,
  locale,
  weekStartDay,
}: ReportBodyProps) {
  const { t } = useTranslation(['report', 'onboarding', 'common']);
  const { payload } = report;
  const open = report.in_progress;
  const period = open ? 'open' : 'closed';
  const view = filtered(payload, filters);
  const active = hasFilters(filters);
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const minimumPercent = formatPercent(GROUP_MINIMUM / 100, locale);
  const unitShort = (unit: MeasureUnit) => t(`onboarding:firstHabit.units.${unit}.short`);
  const shortDate = (date: string) =>
    formatLocalDate(date, locale, { day: 'numeric', month: 'short' }).replace('.', '');

  if (active && view.habits.length === 0)
    return (
      <EmptyState
        illustration="empty-dashboard"
        title={t('state.noHabitsTitle')}
        headingLevel={2}
        action={
          <Button type="button" variant="secondary" icon={FilterX} onClick={onClearFilters}>
            {t('common:filters.clear')}
          </Button>
        }
      >
        {t('state.noHabits')}
      </EmptyState>
    );

  const { summary } = view;
  const habitsWithTime = view.habits.flatMap((line) =>
    line.time && line.time.scheduled_minutes + line.time.focused_minutes > 0
      ? [{ line, time: line.time }]
      : [],
  );
  const habitsWithPlan = view.habits.flatMap((line) =>
    line.plan && line.plan.sessions > 0 ? [{ line, plan: line.plan }] : [],
  );
  const habitsWithExtra = view.habits.flatMap((line) =>
    line.extra ? [{ line, extra: line.extra }] : [],
  );
  const branches = branchesOf(payload.groups, view.habits, filters).filter(
    (branch) => branch.result !== null,
  );
  const branchesWithTime = branches.filter(
    (branch) => branch.scheduled_minutes + branch.focused_minutes > 0,
  );
  const heatmap = heatmapOf(payload.heatmap, view.habits, filters);
  const goals = goalsOf(payload.goals, filters);
  const { weeks, months } = payload.breakdown;
  const yearly = report.horizon === 'year';
  // A report saved on the device before the yearly ones has no quarters.
  const quarters = yearly ? payload.breakdown.quarters : [];

  if (section === 'habits') {
    const approvedOf = (lines: readonly ReportHabit[]) => {
      const group = groupOf(lines);
      return group.habits === 0
        ? undefined
        : t('habits.approved', { approved: group.habits_approved, count: group.habits });
    };
    const itemsOf = (lines: readonly ReportHabit[]) =>
      sortedHabits(lines, organize.sort).map((line) => (
        <Card key={line.habit} as="li">
          <HabitResultRow {...habitRow(line)} />
        </Card>
      ));
    const approvalOf = (lines: readonly ReportHabit[]) => {
      const progress = approvedOf(lines);
      const group = groupOf(lines);
      return {
        ...(progress ? { progress } : {}),
        complete: group.habits > 0 && group.habits_approved === group.habits,
      };
    };
    const byArea = (): GroupedSectionGroup[] =>
      habitAreas(payload.groups, view.habits).map(({ area, habits, categories }) => ({
        key: area,
        label: nameOf('area', area),
        link: <RouterLink to={`/habits?view=area&area=${area}`} />,
        ...approvalOf(habits),
        subgroups: categories.map(({ category, habits: lines }) => ({
          key: category,
          heading: {
            label: nameOf('category', category),
            link: <RouterLink to={`/habits?area=${area}&category=${category}`} />,
          },
          items: itemsOf(lines),
        })),
      }));
    const byResult = (): GroupedSectionGroup[] =>
      habitsByResult(view.habits).map(({ value, habits }) => ({
        key: `result-${value}`,
        label: t(`result.${resultKey(value, open)}`),
        progress: t('habits.count', { count: habits.length }),
        subgroups: [{ key: 'all', items: itemsOf(habits) }],
      }));
    const byPolarity = (): GroupedSectionGroup[] =>
      habitsByPolarity(view.habits).map(({ value, habits }) => ({
        key: `polarity-${value}`,
        label: t(`filters.${value}`),
        ...approvalOf(habits),
        subgroups: [{ key: 'all', items: itemsOf(habits) }],
      }));
    const groups = { area: byArea, result: byResult, polarity: byPolarity }[organize.group]();
    const isOpen = (key: string) =>
      toggledAreas[key] ?? (view.habits.length <= OPEN_HABITS || key === groups[0]?.key);
    return (
      <Stack gap={6}>
        <GroupedSection
          title={t('habits.title')}
          progress={approvedOf(view.habits)}
          columns={2}
          expandAllLabel={t('habits.expandAll')}
          collapseAllLabel={t('habits.collapseAll')}
          completeLabel={t('habits.allApproved')}
          openKeys={groups.flatMap(({ key }) => (isOpen(key) ? [key] : []))}
          onOpenChange={onToggleAreas}
          groups={groups}
        />
        {habitsWithExtra.length > 0 ? (
          <ReportBlock title={t('extra.title')}>
            <Stack gap={3} columns={2}>
              {habitsWithExtra.map(({ line, extra }) => {
                const unit = unitShort(extra.unit);
                const value = (amount: number) => `${number.format(amount)} ${unit}`.trim();
                const facts = [
                  t('extra.total', { total: value(extra.total), logs: extra.logs }),
                  extra.average_per_log === null
                    ? null
                    : t('extra.perLog', { value: value(extra.average_per_log) }),
                  t('extra.perDay', { value: value(extra.average_per_day) }),
                  extra.pace_min_per_km === null
                    ? null
                    : t('extra.pace', { value: number.format(extra.pace_min_per_km) }),
                ].filter((fact): fact is string => fact !== null);
                return (
                  <Card key={line.habit}>
                    <Stack gap={3}>
                      <Stack gap={1}>
                        <Text as="h3" variant="title">
                          {line.title}
                        </Text>
                        <Text variant="bodySm" tone="muted">
                          {facts.join(' · ')}
                        </Text>
                      </Stack>
                      {extra.trend.length > 1 ? (
                        <TrendLine
                          label={t('extra.trend', { habit: line.title })}
                          points={extra.trend.map((point) => ({
                            label: shortDate(point.period_start),
                            value: point.value,
                            text: value(point.value),
                          }))}
                          tableHeaders={{ period: t('extra.period'), value: t('extra.value') }}
                        />
                      ) : null}
                    </Stack>
                  </Card>
                );
              })}
            </Stack>
          </ReportBlock>
        ) : null}
      </Stack>
    );
  }

  if (section === 'areas')
    return branches.length === 0 ? (
      <EmptyState
        illustration="empty-dashboard"
        title={t('branches.emptyTitle')}
        headingLevel={2}
        action={null}
      >
        {t('summary.nothingDue')}
      </EmptyState>
    ) : (
      <ReportBlock
        title={t('branches.title')}
        info={{
          label: t('branches.guide.title'),
          content: (
            <GuideText
              lines={[
                t('branches.guide.progress'),
                t('minimum.mark', { percent: minimumPercent }),
                t('branches.guide.target'),
              ]}
            />
          ),
        }}
      >
        {organize.areas === 'area' ? (
          <Card>
            {branchBars(
              t('branches.title'),
              branches.filter(({ kind }) => kind === 'area'),
            )}
          </Card>
        ) : (
          <Stack gap={3} columns={2} align="start">
            {branchesByArea(branches).map((area) => {
              const [first] = area;
              if (!first) return null;
              return (
                <Card key={`${first.kind}:${first.key}`}>
                  {branchBars(t('branches.label', { area: nameOf(first.kind, first.key) }), area)}
                </Card>
              );
            })}
          </Stack>
        )}
      </ReportBlock>
    );

  if (section === 'time')
    return habitsWithTime.length === 0 && habitsWithPlan.length === 0 ? (
      <EmptyState
        illustration="empty-dashboard"
        title={t('time.emptyTitle')}
        headingLevel={2}
        action={null}
      >
        {t('time.empty')}
      </EmptyState>
    ) : (
      <Stack gap={6}>
        {habitsWithTime.length > 0 ? (
          <ReportBlock title={t('time.title')}>
            <TimeTotals
              focused={habitsWithTime.reduce((sum, { time }) => sum + time.focused_minutes, 0)}
              scheduled={habitsWithTime.reduce((sum, { time }) => sum + time.scheduled_minutes, 0)}
            />
            <Stack gap={3} columns={organize.time === 'both' ? 2 : 1} align="start">
              {organize.time === 'branch' ? null : (
                <TimeCard
                  title={t('time.byHabit')}
                  label={t('time.label')}
                  nameHeader={t('time.name')}
                  locale={locale}
                  items={habitsWithTime.map(({ line, time }) => ({
                    id: line.habit,
                    label: line.title,
                    color: areaColor[line.area] ?? ('slate' as const),
                    focusedMinutes: time.focused_minutes,
                    scheduledMinutes: time.scheduled_minutes,
                  }))}
                />
              )}
              {organize.time === 'habit' ? null : (
                <TimeCard
                  title={t('time.byBranch')}
                  label={t('time.branchesLabel')}
                  nameHeader={t('time.branch')}
                  locale={locale}
                  items={branchesWithTime.map((branch) => ({
                    id: `${branch.kind}:${branch.key}`,
                    label: nameOf(branch.kind, branch.key),
                    focusedMinutes: branch.focused_minutes,
                    scheduledMinutes: branch.scheduled_minutes,
                  }))}
                />
              )}
            </Stack>
          </ReportBlock>
        ) : null}
        {habitsWithPlan.length > 0 ? (
          <ReportBlock title={t('plans.title')}>
            <Card>
              <Stack as="ul" gap={1}>
                {habitsWithPlan.map(({ line, plan }, index) => (
                  <PlanCountsRow
                    key={line.habit}
                    as="li"
                    divider={index > 0}
                    locale={locale}
                    title={line.title}
                    counts={{
                      sessions: plan.sessions,
                      planned: plan.items_planned,
                      done: plan.items_done,
                      moved: plan.items_moved,
                      backlogDone: plan.backlog_done,
                    }}
                    labels={{
                      sessions: t('plans.sessions'),
                      planned: t('plans.planned'),
                      done: t('plans.done'),
                      moved: t('plans.moved'),
                      backlogDone: t('plans.backlogDone'),
                    }}
                    doneText={(done, planned) => t('plans.doneText', { done, planned })}
                  />
                ))}
              </Stack>
            </Card>
          </ReportBlock>
        ) : null}
      </Stack>
    );

  const weekRows = weeks.map((week, index) => (
    <ListRow
      key={week.period_start}
      as="li"
      divider={index > 0}
      control="chevron"
      asChild
      title={t('breakdown.week', { number: week.week_number })}
      description={t('breakdown.range', weekRangeParts(week.period_start, week.period_end, locale))}
    >
      <RouterLink to={`/reports/week/${week.period_start}`} />
    </ListRow>
  ));

  const dayMap = heatmap.some((day) => day.due > 0) ? (
    <ReportCard
      title={t('heatmap.title')}
      {...(report.horizon === 'week'
        ? {
            info: {
              label: t('heatmap.guide.title'),
              content: (
                <GuideText
                  lines={[
                    t('heatmap.guide.progress'),
                    t('minimum.mark', { percent: minimumPercent }),
                  ]}
                />
              ),
            },
          }
        : {})}
    >
      {report.horizon === 'week' ? (
        <BarList
          label={t('heatmap.label')}
          locale={locale}
          nameHeader={t('heatmap.date')}
          valueHeader={t('summary.compliance')}
          minimumHeader={t('minimum.name')}
          period={period}
          items={heatmap
            .filter((day) => day.due > 0)
            .map((day) => ({
              id: day.date,
              label: t('branches.row', {
                branch: capitalizeFirst(
                  formatLocalDate(day.date, locale, { weekday: 'long', day: 'numeric' }),
                  locale,
                ),
                met: day.met,
                due: day.due,
              }),
              value: (day.met * 100) / day.due,
              minimum: GROUP_MINIMUM,
            }))}
        />
      ) : (
        <Heatmap
          size="md"
          label={t('heatmap.label')}
          days={heatmap.map((day) => ({
            ...day,
            level: day.level as HeatmapDay['level'],
          }))}
          weekStart={(weekStartDay + 1) % 7}
          legend={{ less: t('heatmap.less'), more: t('heatmap.more') }}
          tableHeaders={{ date: t('heatmap.date'), value: t('heatmap.value') }}
          describe={(day) => ({
            date: formatLocalDate(day.date, locale, {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            }),
            value: day.due ? t('heatmap.day', { met: day.met, due: day.due }) : t('heatmap.none'),
          })}
        />
      )}
    </ReportCard>
  ) : null;

  return (
    <Stack gap={6}>
      {summary.result === null ? (
        <Card>
          <Stack gap={1}>
            <Text as="h2" variant="title">
              {t('summary.nothingDueTitle')}
            </Text>
            <Text variant="bodySm" tone="muted">
              {t('summary.nothingDue')}
            </Text>
          </Stack>
        </Card>
      ) : (
        <ReportSummary
          report={report}
          reports={reports}
          filters={filters}
          result={summary.result}
        />
      )}

      {progress}
      {yearly && !active ? (
        <ReportVision
          year={yearOf(report.period_start)}
          areaName={(area) => nameOf('area', area)}
        />
      ) : null}
      {yearly ? dayMap : null}

      <Stack gap={6} columns={goals.length > 0 ? 2 : 1}>
        <Stack gap={6}>
          {yearly ? null : dayMap}

          {quarters.length > 0 ? (
            <ListSection title={t('breakdown.quarters')}>
              {quarters.map((quarter, index) => (
                <ListRow
                  key={quarter.period_start}
                  as="li"
                  divider={index > 0}
                  control="chevron"
                  asChild
                  title={t('period.quarter', quarterParts(quarter.period_start))}
                >
                  <RouterLink to={`/reports/quarter/${quarter.period_start}`} />
                </ListRow>
              ))}
            </ListSection>
          ) : null}

          {months.length > 0 ? (
            <ListSection title={t(yearly ? 'breakdown.monthsOfYear' : 'breakdown.months')}>
              {months.map((month, index) => (
                <ListRow
                  key={month.period_start}
                  as="li"
                  divider={index > 0}
                  control="chevron"
                  asChild
                  title={formatLocalDate(month.period_start, locale, {
                    month: 'long',
                    year: 'numeric',
                  })}
                >
                  <RouterLink to={`/reports/month/${month.period_start}`} />
                </ListRow>
              ))}
            </ListSection>
          ) : null}

          {weeks.length > 0 && months.length > 0 ? (
            <Disclosure
              label={t('breakdown.weeks')}
              count={weeks.length}
              locale={locale}
              headingLevel={2}
            >
              <Stack as="ul" gap={1}>
                {weekRows}
              </Stack>
            </Disclosure>
          ) : weeks.length > 0 ? (
            <ListSection title={t('breakdown.weeks')}>{weekRows}</ListSection>
          ) : null}
        </Stack>
        {goals.length > 0 ? (
          <ReportGoals goals={goals} onOpen={(id) => onOpen({ kind: 'goal', id })} />
        ) : null}
      </Stack>
    </Stack>
  );

  function branchBars(label: string, rows: readonly Branch[]) {
    return (
      <BarList
        label={label}
        locale={locale}
        nameHeader={t('time.branch')}
        valueHeader={t('summary.compliance')}
        minimumHeader={t('minimum.name')}
        noteHeader={t('branches.target')}
        statusHeader={t('filters.result')}
        period={period}
        items={rows.map((branch) => {
          const result = resultKey(branch.result ?? 'failed', open);
          return {
            id: `${branch.kind}:${branch.key}`,
            label: t('branches.row', {
              branch: nameOf(branch.kind, branch.key),
              met: branch.met,
              due: branch.due,
            }),
            level: BRANCH_LEVEL[branch.kind],
            value: branch.compliance_pct ?? 0,
            minimum: GROUP_MINIMUM,
            note: t('branches.atTarget', { count: branch.at_target }),
            tone: RESULT_TONE[result],
            statusLabel: t(`result.${result}`),
          };
        })}
      />
    );
  }

  function habitRow(line: ReportHabit): HabitResultRowProps {
    const shared = {
      locale,
      title: line.title,
      // Under its category the subcategory is enough.
      description:
        organize.group === 'area'
          ? nameOf('subcategory', line.subcategory)
          : t('habits.branch', {
              category: nameOf('category', line.category),
              subcategory: nameOf('subcategory', line.subcategory),
            }),
      color: areaColor[line.area] ?? ('slate' as const),
      unit: unitShort(line.unit),
      onTitleClick: () => onOpen({ kind: 'habit', id: line.habit }),
      titleHint: t('habits.open'),
    };
    const freeze = line.protected_by_freeze
      ? { protectedByFreeze: true as const, freezeLabel: t('habits.freeze') }
      : {};
    if (line.result === 'not_evaluated')
      return {
        ...shared,
        ...freeze,
        description: t('habits.notEvaluated'),
        result: 'not_evaluated',
        resultLabel: t('result.not_evaluated'),
      };
    const needed = neededOf(line, report.horizon);
    return {
      ...shared,
      ...freeze,
      period,
      ...(needed === null
        ? {}
        : {
            minimum: {
              value: (needed * 100) / line.due,
              text: t('habits.needed', { needed, due: line.due }),
            },
          }),
      metText: (met, due) => t('habits.metOf', { met, due }),
      result: line.result,
      resultLabel: t(`result.${resultKey(line.result, open)}`),
      compliance: line.compliance_pct ?? 0,
      complianceText: (value) => t('habits.compliance', { percent: value }),
      figures: {
        due: line.due,
        met: line.met,
        atTarget: line.at_target,
        total: line.total_value,
        average: line.average_value,
        bestStreak: line.best_streak,
      },
      labels: {
        met: t('habits.met'),
        atTarget: t('habits.atTarget'),
        total: t('habits.total'),
        average: t('habits.average'),
        bestStreak: t('habits.bestStreak'),
      },
    };
  }
}
