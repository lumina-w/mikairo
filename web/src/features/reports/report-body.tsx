import {
  BarList,
  type BarListLevel,
  type BarListTone,
  Button,
  Card,
  CollapsibleSection,
  Disclosure,
  EmptyState,
  GoalPaceRow,
  GroupedSection,
  HabitResultRow,
  type HabitResultRowProps,
  Heatmap,
  type HeatmapDay,
  ListRow,
  ListSection,
  PlanCountsRow,
  PlannedVsLogged,
  type PlannedVsLoggedProps,
  Stack,
  Text,
  TrendLine,
} from '@mikairo/ui';
import { FilterX } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router';
import {
  filtered,
  groupOf,
  hasFilters,
  type ReportFilters,
  type ReportHabit,
} from '@/features/reports/r29-group';
import { GroupSummary } from '@/features/reports/group-summary';
import { quarterParts, yearOf } from '@/features/reports/report-periods';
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
import type { Report } from '@/features/reports/use-reports';
import type { components } from '@/shared/api/schema.gen';
import { formatLocalDate, weekRangeParts } from '@/shared/lib/dates';
import { capitalizeFirst } from '@/shared/lib/format';
import { areaColor } from '@/shared/lib/life-areas';

type MeasureUnit = components['schemas']['MeasureUnit'];

/** With more habits than these, only the first area starts open. */
const OPEN_HABITS = 6;

/** The goals on screen before the person asks for the rest. */
const SHOWN_GOALS = 4;

const BRANCH_LEVEL: Record<BranchKind, BarListLevel> = { area: 0, category: 1, subcategory: 2 };
const RESULT_TONE: Record<NonNullable<Branch['result']>, BarListTone> = {
  approved_target: 'achievement',
  approved: 'success',
  failed: 'warning',
};

export type NameOf = (
  kind: 'area' | 'category' | 'subcategory' | 'goal' | 'label',
  key: string,
) => string;

interface ReportBodyProps {
  report: Report;
  /** How the compliance changes over the periods, for the summary. */
  progress: ReactNode;
  /** The part of the report on screen; each one recomputes for the filters. */
  section: ReportSection;
  filters: ReportFilters;
  onClearFilters: () => void;
  nameOf: NameOf;
  locale: string;
  /** Contract numbering, 0 = Monday (R12). */
  weekStartDay: number;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack as="section" gap={3}>
      <Text as="h2" variant="heading3">
        {title}
      </Text>
      {children}
    </Stack>
  );
}

/** The focused against the scheduled time of some habits or branches. */
function TimeCard({
  title,
  ...chart
}: { title: string } & Pick<PlannedVsLoggedProps, 'items' | 'label' | 'locale' | 'nameHeader'>) {
  const { t } = useTranslation('report');
  return (
    <Card>
      <Stack gap={3}>
        <Text as="h3" variant="title">
          {title}
        </Text>
        <PlannedVsLogged
          {...chart}
          focusedLabel={t('time.focused')}
          scheduledLabel={t('time.scheduled')}
          valueText={(focused, scheduled) => t('time.value', { focused, scheduled })}
        />
      </Stack>
    </Card>
  );
}

/** One section of a report for the chosen filters (flow 17): summary, habits, areas or time. */
export function ReportBody({
  report,
  progress,
  section,
  filters,
  onClearFilters,
  nameOf,
  locale,
  weekStartDay,
}: ReportBodyProps) {
  const { t } = useTranslation(['report', 'onboarding', 'common']);
  const { payload } = report;
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const view = filtered(payload, filters);
  const active = hasFilters(filters);
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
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
    const areas = habitAreas(payload.groups, view.habits);
    const isOpen = (area: string) =>
      toggled[area] ?? (view.habits.length <= OPEN_HABITS || area === areas[0]?.area);
    const approvedOf = (lines: readonly ReportHabit[]) => {
      const group = groupOf(lines);
      return group.habits === 0
        ? undefined
        : t('habits.approved', { approved: group.habits_approved, count: group.habits });
    };
    return (
      <Stack gap={6}>
        <GroupedSection
          title={t('habits.title')}
          progress={approvedOf(view.habits)}
          columns={2}
          expandAllLabel={t('habits.expandAll')}
          collapseAllLabel={t('habits.collapseAll')}
          completeLabel={t('habits.allApproved')}
          openKeys={areas.flatMap(({ area }) => (isOpen(area) ? [area] : []))}
          onOpenChange={(keys, open) =>
            setToggled((before) => ({
              ...before,
              ...Object.fromEntries(keys.map((key) => [key, open])),
            }))
          }
          groups={areas.map(({ area, habits, categories }) => {
            const progress = approvedOf(habits);
            const group = groupOf(habits);
            return {
              key: area,
              label: nameOf('area', area),
              link: <RouterLink to={`/habits?view=area&area=${area}`} />,
              color: areaColor[area] ?? ('slate' as const),
              ...(progress ? { progress } : {}),
              complete: group.habits > 0 && group.habits_approved === group.habits,
              subgroups: categories.map(({ category, habits: lines }) => ({
                key: category,
                heading: {
                  label: nameOf('category', category),
                  link: <RouterLink to={`/habits?area=${area}&category=${category}`} />,
                },
                items: lines.map((line) => (
                  <Card key={line.habit} as="li">
                    <HabitResultRow {...habitRow(line)} />
                  </Card>
                )),
              })),
            };
          })}
        />
        {habitsWithExtra.length > 0 ? (
          <Section title={t('extra.title')}>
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
          </Section>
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
      <Section title={t('branches.title')}>
        <Stack gap={3} columns={2}>
          {branchesByArea(branches).map((area) => {
            const [first] = area;
            if (!first) return null;
            return (
              <Card key={`${first.kind}:${first.key}`}>
                <BarList
                  label={t('branches.label', { area: nameOf(first.kind, first.key) })}
                  locale={locale}
                  nameHeader={t('time.branch')}
                  valueHeader={t('summary.compliance')}
                  statusHeader={t('filters.result')}
                  items={area.map((branch) => ({
                    id: `${branch.kind}:${branch.key}`,
                    label: t('branches.row', {
                      branch: nameOf(branch.kind, branch.key),
                      met: branch.met,
                      due: branch.due,
                    }),
                    level: BRANCH_LEVEL[branch.kind],
                    value: branch.compliance_pct ?? 0,
                    tone: RESULT_TONE[branch.result ?? 'failed'],
                    statusLabel: t(`result.${branch.result ?? 'failed'}`),
                    ...(branch.kind === 'area'
                      ? { color: areaColor[branch.key] ?? ('slate' as const) }
                      : {}),
                  }))}
                />
              </Card>
            );
          })}
        </Stack>
      </Section>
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
          <Section title={t('time.title')}>
            <Stack gap={3} columns={2}>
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
            </Stack>
          </Section>
        ) : null}
        {habitsWithPlan.length > 0 ? (
          <Section title={t('plans.title')}>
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
          </Section>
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
    <Section title={t('heatmap.title')}>
      <Card>
        {report.horizon === 'week' ? (
          <BarList
            label={t('heatmap.label')}
            locale={locale}
            nameHeader={t('heatmap.date')}
            valueHeader={t('summary.compliance')}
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
      </Card>
    </Section>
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
        <GroupSummary
          group={{ ...summary, result: summary.result }}
          title={active ? t('summary.titleFiltered') : t('summary.title')}
          coins={active ? summary.coins : payload.coins.earned}
          freezesUsed={active ? summary.freezes_used : payload.coins.freezes_used}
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
          <CollapsibleSection
            title={t('goals.title')}
            limit={SHOWN_GOALS}
            moreLabel={(count) => t('goals.more', { count })}
            lessLabel={t('goals.less')}
            groups={[
              {
                key: 'goals',
                items: goals.map((goal) => (
                  <Card key={goal.goal} as="li" padding="sm">
                    <GoalPaceRow
                      locale={locale}
                      title={goal.title}
                      horizonLabel={t(`goals.horizon.${goal.horizon}`)}
                      status={goal.status}
                      statusLabel={t(`goals.status.${goal.status}`)}
                      progress={goal.progress_pct}
                      expected={goal.expected_pct}
                      labels={{ progress: t('goals.progress'), expected: t('goals.expected') }}
                      progressText={(progress, expected) =>
                        t('goals.progressText', { progress, expected })
                      }
                    />
                  </Card>
                )),
              },
            ]}
          />
        ) : null}
      </Stack>
    </Stack>
  );

  function habitRow(line: ReportHabit): HabitResultRowProps {
    const shared = {
      locale,
      title: line.title,
      description: nameOf('subcategory', line.subcategory),
      unit: unitShort(line.unit),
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
    return {
      ...shared,
      ...freeze,
      result: line.result,
      resultLabel: t(`result.${line.result}`),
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
        due: t('habits.due'),
        met: t('habits.met'),
        atTarget: t('habits.atTarget'),
        total: t('habits.total'),
        average: t('habits.average'),
        bestStreak: t('habits.bestStreak'),
      },
    };
  }
}
