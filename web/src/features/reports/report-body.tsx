import {
  Card,
  EmptyState,
  Button,
  GoalPaceRow,
  GroupResultCard,
  HabitResultRow,
  type HabitResultRowProps,
  Heatmap,
  type HeatmapDay,
  ListRow,
  ListSection,
  PeriodResultRow,
  PlanCountsRow,
  PlannedVsLogged,
  Stack,
  Text,
  TrendLine,
} from '@mikairo/ui';
import { FilterX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router';
import {
  filtered,
  hasFilters,
  type ReportFilters,
  type ReportHabit,
} from '@/features/reports/r29-group';
import { branchesOf, goalsOf, heatmapOf } from '@/features/reports/report-view';
import type { Report } from '@/features/reports/use-reports';
import type { components } from '@/shared/api/schema.gen';
import { formatLocalDate, weekRangeParts } from '@/shared/lib/dates';

type MeasureUnit = components['schemas']['MeasureUnit'];

export type NameOf = (
  kind: 'area' | 'category' | 'subcategory' | 'goal' | 'label',
  key: string,
) => string;

interface ReportBodyProps {
  report: Report;
  filters: ReportFilters;
  onClearFilters: () => void;
  nameOf: NameOf;
  locale: string;
  /** Contract numbering, 0 = Monday (R12). */
  weekStartDay: number;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Stack as="section" gap={3}>
      <Text as="h2" variant="heading3">
        {title}
      </Text>
      {children}
    </Stack>
  );
}

/** The sections of one report for the chosen filters (flow 17): summary, habits, branches and the rest. */
export function ReportBody({
  report,
  filters,
  onClearFilters,
  nameOf,
  locale,
  weekStartDay,
}: ReportBodyProps) {
  const { t } = useTranslation(['report', 'onboarding']);
  const { payload } = report;
  const view = filtered(payload, filters);
  const active = hasFilters(filters);
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const percent = (value: number) =>
    new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(
      value / 100,
    );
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
            {t('filters.clear')}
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
  const heatmap = heatmapOf(payload.heatmap, view.habits, filters);
  const goals = goalsOf(payload.goals, filters);
  const { weeks, months } = payload.breakdown;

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
        <GroupResultCard
          headingLevel={2}
          locale={locale}
          title={active ? t('summary.titleFiltered') : t('summary.title')}
          description={t('summary.description')}
          result={summary.result}
          resultLabel={t(`result.${summary.result}`)}
          complianceLabel={t('summary.compliance')}
          compliancePct={summary.compliance_pct ?? 0}
          complianceDetail={t('summary.complianceDetail', {
            met: summary.met,
            due: summary.due,
            required: summary.required,
          })}
          averageLabel={t('summary.average')}
          averagePct={summary.average_pct ?? 0}
          averageDetail={t('summary.averageDetail')}
          habitsLabel={t('summary.habits')}
          habitsApproved={summary.habits_approved}
          habitsDetail={t('summary.habitsDetail', { count: summary.habits })}
          coinsLabel={t('summary.coins')}
          coins={active ? summary.coins : payload.coins.earned}
          freezesLabel={t('summary.freezes')}
          freezesUsed={active ? summary.freezes_used : payload.coins.freezes_used}
          bestStreakLabel={t('summary.bestStreak')}
          bestStreak={summary.best_streak}
        />
      )}

      <ListSection title={t('habits.title')}>
        {view.habits.map((line, index) => (
          <HabitResultRow key={line.habit} {...habitRow(line, index)} />
        ))}
      </ListSection>

      {branches.length > 0 ? (
        <ListSection title={t('branches.title')}>
          {branches.map((branch, index) => (
            <PeriodResultRow
              key={`${branch.kind}:${branch.key}`}
              as="li"
              divider={index > 0}
              locale={locale}
              period={nameOf(branch.kind, branch.key)}
              state={branch.result ?? 'failed'}
              stateLabel={t(`result.${branch.result ?? 'failed'}`)}
              total={t('branches.total', { met: branch.met, due: branch.due })}
              compliance={
                branch.compliance_pct === null ? undefined : percent(branch.compliance_pct)
              }
            />
          ))}
        </ListSection>
      ) : null}

      {heatmap.length > 0 ? (
        <Section title={t('heatmap.title')}>
          <Heatmap
            label={t('heatmap.label')}
            days={heatmap.map((day) => ({ ...day, level: day.level as HeatmapDay['level'] }))}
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
        </Section>
      ) : null}

      {habitsWithTime.length > 0 ? (
        <Section title={t('time.title')}>
          <PlannedVsLogged
            label={t('time.label')}
            locale={locale}
            nameHeader={t('time.name')}
            focusedLabel={t('time.focused')}
            scheduledLabel={t('time.scheduled')}
            valueText={(focused, scheduled) => t('time.value', { focused, scheduled })}
            items={habitsWithTime.map(({ line, time }) => ({
              id: line.habit,
              label: line.title,
              focusedMinutes: time.focused_minutes,
              scheduledMinutes: time.scheduled_minutes,
            }))}
          />
        </Section>
      ) : null}

      {goals.length > 0 ? (
        <ListSection title={t('goals.title')}>
          {goals.map((goal, index) => (
            <GoalPaceRow
              key={goal.goal}
              as="li"
              divider={index > 0}
              locale={locale}
              title={goal.title}
              horizonLabel={t(`goals.horizon.${goal.horizon}`)}
              status={goal.status}
              statusLabel={t(`goals.status.${goal.status}`)}
              progress={goal.progress_pct}
              expected={goal.expected_pct}
              labels={{ progress: t('goals.progress'), expected: t('goals.expected') }}
              progressText={(progress, expected) => t('goals.progressText', { progress, expected })}
            />
          ))}
        </ListSection>
      ) : null}

      {habitsWithPlan.length > 0 ? (
        <ListSection title={t('plans.title')}>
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
        </ListSection>
      ) : null}

      {habitsWithExtra.length > 0 ? (
        <Section title={t('extra.title')}>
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
        </Section>
      ) : null}

      {months.length > 0 ? (
        <ListSection title={t('breakdown.months')}>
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

      {weeks.length > 0 ? (
        <ListSection title={t('breakdown.weeks')}>
          {weeks.map((week, index) => (
            <ListRow
              key={week.period_start}
              as="li"
              divider={index > 0}
              control="chevron"
              asChild
              title={t('breakdown.week', { number: week.week_number })}
              description={t(
                'breakdown.range',
                weekRangeParts(week.period_start, week.period_end, locale),
              )}
            >
              <RouterLink to={`/reports/week/${week.period_start}`} />
            </ListRow>
          ))}
        </ListSection>
      ) : null}
    </Stack>
  );

  function habitRow(line: ReportHabit, index: number): HabitResultRowProps {
    const shared = {
      as: 'li' as const,
      divider: index > 0,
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
