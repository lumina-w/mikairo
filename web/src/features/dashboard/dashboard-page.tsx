import { OverflowRegion } from '@/shared/ui/atoms/overflow-region';
import { CardGrid } from '@/shared/ui/templates/card-grid';
import { DashboardFilters } from '@/shared/ui/organisms/dashboard-filters';
import { SupportingText } from '@/shared/ui/atoms/supporting-text';
import { AlertTriangle, Flame, Target, Timer } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { localizedName, useLifeTree } from '@/features/categories/use-life-tree';
import { DESKTOP_QUERY, useMediaQuery } from '@/shared/hooks/use-media-query';
import { useOnline } from '@/shared/hooks/use-online';
import {
  addDaysLocal,
  formatLocalDate,
  todayIn,
  weekDates,
  weekInfo,
  weekRangeParts,
  weekStartFor,
  type LocalDate,
  type WeekStartDay,
} from '@/shared/lib/dates';
import { capitalizeFirst, formatNumber, formatPercent, splitMinutes } from '@/shared/lib/format';
import { Button } from '@/shared/ui/atoms/button';
import { areaColor } from '@/shared/ui/atoms/category-colors';
import { DashboardEmptyArt } from '@/shared/ui/molecules/app-illustrations';
import { Banner } from '@/shared/ui/molecules/banner';
import { EmptyState } from '@/shared/ui/molecules/empty-state';
import { KpiCard } from '@/shared/ui/molecules/kpi-card';
import { SegmentedControl } from '@/shared/ui/molecules/segmented-control';
import { BarList } from '@/shared/ui/organisms/bar-list';
import { ChartCard } from '@/shared/ui/organisms/chart-card';
import { DonutChart } from '@/shared/ui/organisms/charts/donut-chart';
import { TrendLine } from '@/shared/ui/organisms/charts/trend-line';
import { Heatmap, type HeatCell, type HeatLevel } from '@/shared/ui/organisms/heatmap';
import { PlannedVsLogged } from '@/shared/ui/organisms/planned-vs-logged';
import { Page } from '@/shared/ui/templates/page';
import { DashboardSkeleton } from '@/shared/ui/templates/dashboard-skeleton';
import {
  anchorFor,
  quarterOf,
  useDashboard,
  type DashboardPeriod,
  type HabitKind,
} from '@/features/dashboard/use-dashboard';

const PERIODS: readonly DashboardPeriod[] = ['week', 'month', 'quarter'];
const KINDS = { all: undefined, build: 'positive', quit: 'negative' } as const satisfies Record<
  string,
  HabitKind | undefined
>;
type KindFilter = keyof typeof KINDS;

/** Year grid, one column per week from the user's week start; days after today or outside the year are padding. */
function yearWeeks(
  year: number,
  weekStartDay: WeekStartDay,
  today: LocalDate,
  cell: (date: LocalDate) => HeatCell,
): (HeatCell | null)[][] {
  const first = `${String(year)}-01-01`;
  const last = `${String(year)}-12-31`;
  const end = today < last ? today : last;
  const weeks: (HeatCell | null)[][] = [];
  for (
    let start = weekStartFor(first, weekStartDay);
    start <= end;
    start = addDaysLocal(start, 7)
  ) {
    weeks.push(weekDates(start).map((date) => (date < first || date > end ? null : cell(date))));
  }
  return weeks;
}

/** Dashboard (9a to 9d): period tabs and navigation, kind and category filters, KPIs and charts. Online only. */
export function DashboardPage() {
  const { t, i18n } = useTranslation(['dashboard', 'common']);
  const navigate = useNavigate();
  const online = useOnline();
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const [search, setSearch] = useSearchParams();
  const me = useMe();
  const tree = useLifeTree();

  const periodParam = search.get('period');
  const period: DashboardPeriod = PERIODS.includes(periodParam as DashboardPeriod)
    ? (periodParam as DashboardPeriod)
    : 'week';
  const offset = Math.min(0, Number.parseInt(search.get('offset') ?? '0', 10) || 0);
  const typeParam = search.get('type');
  const kind: KindFilter = typeParam === 'build' || typeParam === 'quit' ? typeParam : 'all';
  const category = search.get('cat') ?? undefined;

  const zone = me.data?.timezone ?? 'UTC';
  const weekStartDay = (me.data?.week_start_day ?? 0) as WeekStartDay;
  const today = todayIn(zone);
  const anchor = anchorFor(period, offset, today);
  const data = useDashboard(
    { period, anchor, category, kind: KINDS[kind] },
    anchorFor(period, offset - 1, today),
    online,
  );
  const locale = i18n.language;

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(search);
    for (const [key, value] of Object.entries(patch)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    setSearch(next, { replace: true });
  };

  const periodName = (start: LocalDate, end: LocalDate, short = false): string => {
    if (period === 'week') {
      const number = weekInfo(start, weekStartDay).number;
      return short ? t('period.weekShort', { number }) : t('period.weekName', { number });
    }
    if (period === 'month') {
      const name = formatLocalDate(start, locale, { month: 'long', year: 'numeric' });
      return short ? name : capitalizeFirst(name, locale);
    }
    return t('period.quarterName', { number: quarterOf(start), year: end.slice(0, 4) });
  };

  const summary = data.summary.data;
  const heatmap = data.heatmap.data;
  const weeks = useMemo(() => {
    if (!heatmap) return [];
    const byDate = new Map(heatmap.days.map((day) => [day.date, day]));
    return yearWeeks(heatmap.year, weekStartDay, today, (date) => {
      const day = byDate.get(date);
      const name = formatLocalDate(date, locale, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });
      if (!day || day.due === 0) {
        return { date, level: 0, label: t('charts.heatEmpty', { date: name }) };
      }
      const value = t('charts.heatCell', { date: name, met: day.met, due: day.due });
      return {
        date,
        level: day.level as HeatLevel,
        label: value,
        tooltip: [name, `${String(day.met)}/${String(day.due)}`],
      };
    });
  }, [heatmap, weekStartDay, today, locale, t]);

  const filters = (
    <DashboardFilters
      periodTitle={summary ? periodName(summary.range_start, summary.range_end) : ' '}
      rangeLabel={
        summary
          ? t(
              'common:header.weekRange',
              weekRangeParts(summary.range_start, summary.range_end, locale),
            )
          : ' '
      }
      canGoNext={offset < 0}
      onPrevious={() => update({ offset: String(offset - 1) })}
      onNext={() => update({ offset: offset + 1 >= 0 ? null : String(offset + 1) })}
      kind={kind}
      onKindChange={(value) => update({ type: value === 'all' ? null : value })}
      categories={(tree.data ?? []).flatMap((area) =>
        area.categories.map((item) => ({
          id: item.key,
          name: localizedName(item, locale),
          color: areaColor[area.key] ?? 'slate',
        })),
      )}
      category={category ?? null}
      onCategoryChange={(value) => update({ cat: category === value ? null : value })}
    />
  );

  const header = (
    <SegmentedControl
      label={t('periodLabel')}
      value={period}
      onChange={(value) => update({ period: value, offset: null })}
      options={PERIODS.map((value) => ({ value, label: t(`period.${value}`) }))}
    />
  );

  if (!online && !summary) {
    return (
      <Page title={t('title')} actions={header} wrapActions>
        <Banner variant="offline">{t('common:onlineOnly')}</Banner>
      </Page>
    );
  }
  for (const panel of Object.values(data)) if (panel.isError) throw panel.error;

  const habitsPanel = data.habits.data;
  const categoriesPanel = data.categories.data;
  const plannedPanel = data.planned.data;
  const ready =
    summary && habitsPanel && categoriesPanel && data.trend.data && plannedPanel && data.focus.data;

  if (ready && summary.periods_due === 0 && summary.habits_active === 0) {
    return (
      <Page title={t('title')} actions={header} wrapActions>
        {filters}
        <EmptyState
          illustration={<DashboardEmptyArt />}
          title={t('empty.title')}
          body={t('empty.body')}
          action={<Button onClick={() => void navigate('/today')}>{t('empty.cta')}</Button>}
        />
      </Page>
    );
  }

  const pct = (rate: number | null) => (rate === null ? '—' : formatPercent(rate, locale));
  const previousRate = data.previous.data?.compliance_rate ?? null;
  const delta =
    summary && summary.compliance_rate !== null && previousRate !== null
      ? Math.round((summary.compliance_rate - previousRate) * 100)
      : null;
  const atRiskNames = (data.habits.data?.habits ?? [])
    .filter((item) => item.at_risk)
    .map((item) => item.habit.title);
  const focusSessions = (data.focus.data?.by_habit ?? []).reduce(
    (sum, item) => sum + item.sessions,
    0,
  );
  const hours = (minutes: number) => {
    const { hours: h, minutes: m } = splitMinutes(minutes);
    return m ? `${String(h)} h ${String(m)}` : `${String(h)} h`;
  };
  const trendWeeks = data.trend.data?.weeks ?? [];
  const firstTrend = trendWeeks.find((week) => week.compliance_rate !== null)?.compliance_rate;
  const lastTrend = trendWeeks.findLast((week) => week.compliance_rate !== null)?.compliance_rate;
  const trendDelta =
    firstTrend !== undefined && lastTrend !== undefined && firstTrend !== null && lastTrend !== null
      ? Math.round((lastTrend - firstTrend) * 100)
      : null;
  const signed = (value: number) => (value > 0 ? `+${String(value)}` : String(value));
  const listFormat = new Intl.ListFormat(locale, { type: 'conjunction' });

  return (
    <Page title={t('title')} actions={header} wrapActions>
      {!online ? <Banner variant="offline">{t('common:onlineOnly')}</Banner> : null}
      {filters}
      {!ready ? (
        <DashboardSkeleton label={t('loading')} />
      ) : (
        <>
          <CardGrid variant="dashboard">
            <KpiCard
              label={t('kpi.completion')}
              icon={Target}
              value={pct(summary.compliance_rate)}
              delta={
                delta === null
                  ? t('kpi.noComparison')
                  : t('kpi.vsPrevious', {
                      delta: signed(delta),
                      period: data.previous.data
                        ? periodName(
                            data.previous.data.range_start,
                            data.previous.data.range_end,
                            true,
                          )
                        : '',
                    })
              }
              deltaTone={delta === null ? 'neutral' : delta >= 0 ? 'improve' : 'risk'}
            />
            <KpiCard
              label={t('kpi.longestStreak')}
              icon={Flame}
              value={formatNumber(summary.longest_current_streak?.streak ?? 0, locale, 0)}
              delta={
                summary.longest_current_streak
                  ? t(`kpi.streakUnit.${summary.longest_current_streak.frequency}`, {
                      habit: summary.longest_current_streak.title,
                      count: summary.longest_current_streak.streak,
                    })
                  : t('kpi.noStreak')
              }
            />
            <KpiCard
              label={t('kpi.atRisk')}
              icon={AlertTriangle}
              value={formatNumber(summary.habits_at_risk, locale, 0)}
              delta={
                atRiskNames.length
                  ? listFormat.format(atRiskNames)
                  : summary.habits_at_risk === 0
                    ? t('kpi.noneAtRisk')
                    : undefined
              }
              deltaTone={summary.habits_at_risk > 0 ? 'risk' : 'neutral'}
            />
            <KpiCard
              label={t('kpi.focusMinutes')}
              icon={Timer}
              value={formatNumber(summary.focus_minutes, locale, 0)}
              delta={t('kpi.focusDetail', {
                hours: formatNumber(Math.round(summary.focus_minutes / 60), locale, 0),
                count: focusSessions,
              })}
            />
            <KpiCard
              label={t('kpi.coins')}
              variant="coins"
              wideOnMobile
              value={`+${formatNumber(summary.coins_earned, locale, 0)}`}
              delta={t('kpi.balance', { count: summary.coins_balance })}
            />
          </CardGrid>
          <CardGrid variant="charts">
            <ChartCard
              title={t('charts.byHabit')}
              table={{
                caption: t('charts.byHabit'),
                columns: [t('charts.cols.habit'), t('charts.cols.completion')],
                rows: habitsPanel.habits.map((item) => [
                  item.habit.title,
                  pct(item.compliance_rate),
                ]),
              }}
            >
              {habitsPanel.habits.length ? (
                <BarList
                  items={habitsPanel.habits.map((item) => ({
                    id: item.habit.id,
                    name: item.habit.title,
                    ratio: item.compliance_rate ?? 0,
                    valueLabel: pct(item.compliance_rate),
                    atRisk: item.at_risk,
                    atRiskLabel: t('common:status.atRisk'),
                  }))}
                />
              ) : (
                <SupportingText size="sm">{t('charts.noData')}</SupportingText>
              )}
            </ChartCard>
            <ChartCard
              title={t('charts.byCategory')}
              subtitle={t('charts.categoryNote')}
              table={{
                caption: t('charts.byCategory'),
                columns: [
                  t('charts.cols.category'),
                  t('charts.cols.completion'),
                  t('charts.cols.share'),
                ],
                rows: categoriesPanel.categories.map((item) => [
                  localizedName(item, locale),
                  pct(item.compliance_rate),
                  item.periods_due,
                ]),
              }}
            >
              <DonutChart
                centerValue={pct(summary.compliance_rate)}
                centerLabel={t('charts.overall')}
                segments={categoriesPanel.categories.map((item) => ({
                  id: item.category,
                  name: localizedName(item, locale),
                  color: areaColor[item.area] ?? 'slate',
                  value: item.periods_due,
                  valueLabel: pct(item.compliance_rate),
                }))}
              />
            </ChartCard>
            <ChartCard
              title={t('charts.trend')}
              subtitle={
                trendDelta === null
                  ? undefined
                  : t('charts.trendDelta', { delta: signed(trendDelta), weeks: trendWeeks.length })
              }
              table={{
                caption: t('charts.trend'),
                columns: [t('charts.cols.week'), t('charts.cols.completion')],
                rows: trendWeeks.map((week) => [
                  t('period.weekName', { number: week.week_number }),
                  pct(week.compliance_rate),
                ]),
              }}
            >
              <TrendLine
                points={trendWeeks.map((week) => ({
                  label: String(week.week_number),
                  value: week.compliance_rate,
                }))}
              />
            </ChartCard>
            {plannedPanel.habits.length ? (
              <ChartCard
                title={t('charts.planned')}
                table={{
                  caption: t('charts.planned'),
                  columns: [
                    t('charts.cols.habit'),
                    t('charts.cols.planned'),
                    t('charts.cols.session'),
                    t('charts.cols.manual'),
                  ],
                  rows: plannedPanel.habits.map((item) => [
                    item.habit.title,
                    hours(item.planned_minutes),
                    hours(item.timer_minutes),
                    hours(item.manual_minutes),
                  ]),
                }}
              >
                <PlannedVsLogged
                  legend={{
                    planned: t('charts.plannedLabel'),
                    session: t('charts.session'),
                    manual: t('charts.manual'),
                  }}
                  items={plannedPanel.habits.map((item) => ({
                    id: item.habit.id,
                    name: item.habit.title,
                    plannedMinutes: item.planned_minutes,
                    sessionMinutes: item.timer_minutes,
                    manualMinutes: item.manual_minutes,
                    valueLabel: t('charts.plannedValue', {
                      logged: hours(item.timer_minutes + item.manual_minutes),
                      planned: hours(item.planned_minutes),
                    }),
                    caption: `${hours(item.timer_minutes)} ${t('charts.session').toLowerCase()} · ${hours(item.manual_minutes)} ${t('charts.manual').toLowerCase()}`,
                  }))}
                />
              </ChartCard>
            ) : null}
            {heatmap ? (
              <ChartCard
                interactive
                wide
                title={t('charts.year', { year: heatmap.year })}
                subtitle={t('charts.daysWithLogs', {
                  count: heatmap.days.filter((day) => day.met > 0).length,
                })}
                table={{
                  caption: t('charts.year', { year: heatmap.year }),
                  columns: [t('charts.cols.date'), t('charts.cols.met')],
                  rows: heatmap.days
                    .filter((day) => day.due > 0)
                    .map((day) => [
                      formatLocalDate(day.date, locale, { day: 'numeric', month: 'short' }),
                      `${String(day.met)}/${String(day.due)}`,
                    ]),
                }}
              >
                <OverflowRegion>
                  <Heatmap
                    label={t('charts.year', { year: heatmap.year })}
                    weeks={weeks}
                    size={desktop ? 'lg' : 'sm'}
                    legend={{ less: t('charts.less'), more: t('charts.more') }}
                  />
                </OverflowRegion>
              </ChartCard>
            ) : null}
          </CardGrid>
        </>
      )}
    </Page>
  );
}
