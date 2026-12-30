import { BarList, Card, KpiCard, ListRow, Stack, Text, TrendLine } from '@mikairo/ui';
import { BarChart3, CalendarCheck, ShieldCheck, Target } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import {
  addCounts,
  byArea,
  byWeekday,
  type CalendarTrend,
  changeInPoints,
  countDays,
  fullDays,
  type HabitSummary,
  type Kind,
  kindOf,
  percentOf,
  type PeriodLine,
  share,
  trendCounts,
} from '@/features/calendar/period-model';
import { ofKind } from '@/features/calendar/use-calendar-filters';
import type { PeriodSize } from '@/features/calendar/use-trend';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { nameIn } from '@/features/habits/habit-list/habit-groups';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';
import { formatPercent } from '@/shared/lib/format';
import { areaColor } from '@/shared/lib/life-areas';

const KINDS = ['build', 'quit'] as const;
const KIND_ICON = { build: Target, quit: ShieldCheck } as const;

/** How the period goes at a glance: each kind against the same days of the one before, and full days. */
export function PeriodSummary({
  size,
  lines,
  trend,
  includes,
}: {
  size: PeriodSize;
  lines: readonly PeriodLine[];
  /** Left out while it loads or when it fails: the summary stands without the comparison. */
  trend: CalendarTrend | undefined;
  includes: (habit: HabitSummary) => boolean;
}) {
  const { t, i18n } = useTranslation('calendar');
  const locale = i18n.language;
  const changeOf = (kind: Kind) => {
    if (!trend) return {};
    const habits = trend.habits.filter(({ habit }) => kindOf(habit) === kind && includes(habit));
    const change = changeInPoints(
      countDays(ofKind(lines, kind)),
      addCounts(habits.map(({ comparison }) => comparison)),
    );
    if (change === null) return { delta: t('summary.none') };
    const names = { count: Math.abs(change), period: t(`summary.${size}Before`) };
    if (change === 0) return { delta: t('summary.same', names) };
    return change > 0
      ? { delta: t('summary.up', names), deltaTone: 'improvement' as const }
      : { delta: t('summary.down', names), deltaTone: 'risk' as const };
  };
  const days = fullDays(lines);
  const cards = KINDS.flatMap((kind) => {
    const value = share(countDays(ofKind(lines, kind)));
    return value === null
      ? []
      : [
          <KpiCard
            key={kind}
            icon={KIND_ICON[kind]}
            iconTone="action"
            label={t(`summary.${kind}`)}
            locale={locale}
            value={value}
            numberFormat={{ style: 'percent', maximumFractionDigits: 0 }}
            {...changeOf(kind)}
          />,
        ];
  });
  if (cards.length === 0) return null;
  return (
    <Stack as="section" direction="horizontal" gap={3} wrap aria-label={t('summary.label')}>
      {cards}
      {days.closed > 0 ? (
        <KpiCard
          icon={CalendarCheck}
          iconTone="reward"
          label={t('summary.fullDays')}
          locale={locale}
          value={days.met}
          delta={t('summary.ofDays', { count: days.closed })}
        />
      ) : null}
    </Stack>
  );
}

function ChartCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card as="section" aria-label={title}>
      <Stack gap={3}>
        <Text as="h3" variant="title">
          {title}
        </Text>
        {children}
      </Stack>
    </Card>
  );
}

/** One line per kind of habit over the last periods, each on its own 0 to 100 chart. */
export function TrendCharts({
  size,
  trend,
  includes,
  today,
}: {
  size: PeriodSize;
  trend: CalendarTrend | undefined;
  includes: (habit: HabitSummary) => boolean;
  today: LocalDate;
}) {
  const { t, i18n } = useTranslation('calendar');
  const locale = i18n.language;
  if (!trend) return null;
  const charts = KINDS.flatMap((kind) => {
    const counts = trendCounts(
      trend,
      trend.habits.filter(({ habit }) => kindOf(habit) === kind && includes(habit)),
    );
    // A period with nothing due is no point: 0 % would read as a bad one.
    const points = trend.periods.flatMap(({ start, end }, index) => {
      const count = counts[index];
      const percent = count ? percentOf(count) : null;
      if (!count || percent === null) return [];
      return [
        {
          label: formatLocalDate(
            start,
            locale,
            size === 'week' ? { day: 'numeric', month: 'short' } : { month: 'short' },
          ).replace('.', ''),
          value: percent,
          open: end >= today,
          text: t('trend.point', { ...count, percent: formatPercent(percent / 100, locale) }),
        },
      ];
    });
    return points.length < 2
      ? []
      : [
          <ChartCard key={kind} title={t(`summary.${kind}`)}>
            <TrendLine
              label={t(`trend.${kind}`)}
              max={100}
              points={points}
              tableHeaders={{ period: t('trend.period'), value: t('trend.value') }}
            />
          </ChartCard>,
        ];
  });
  if (charts.length === 0) return null;
  return (
    <Stack as="section" gap={3} aria-label={t(`trend.${size}`)}>
      <Text as="h2" variant="heading2">
        {t(`trend.${size}`)}
      </Text>
      <Stack gap={4} columns={charts.length > 1 ? 2 : 1}>
        {charts}
      </Stack>
    </Stack>
  );
}

/** Where the month goes well and where it slips: by day of the week and by life area. */
export function MonthPatterns({ lines }: { lines: readonly PeriodLine[] }) {
  const { t, i18n } = useTranslation(['calendar', 'common']);
  const locale = i18n.language;
  const tree = useLifeTree();
  const long = t('common:weekdays.long', { returnObjects: true }) as string[];
  const weekdays = byWeekday(lines).flatMap((counts, index) => {
    const value = percentOf(counts);
    return value === null ? [] : [{ id: String(index), label: long[index] ?? '', value }];
  });
  const areas = byArea(lines).map(({ area, counts }) => {
    const node = tree.data?.find(({ key }) => key === area);
    return {
      id: area,
      label: node ? nameIn(node, locale) : area,
      color: areaColor[area] ?? ('slate' as const),
      value: percentOf(counts) ?? 0,
    };
  });
  if (weekdays.length === 0) return null;
  return (
    <Stack gap={4} columns={2}>
      <ChartCard title={t('patterns.weekday')}>
        <BarList
          label={t('patterns.weekday')}
          items={weekdays}
          locale={locale}
          nameHeader={t('patterns.weekdayName')}
          valueHeader={t('patterns.value')}
        />
      </ChartCard>
      <ChartCard title={t('patterns.area')}>
        <BarList
          label={t('patterns.area')}
          items={areas}
          locale={locale}
          nameHeader={t('patterns.areaName')}
          valueHeader={t('patterns.value')}
        />
      </ChartCard>
    </Stack>
  );
}

/** The way to the report of the same period; `current` for the open one. */
export function ReportLink({ size, period }: { size: PeriodSize; period: LocalDate }) {
  const { t } = useTranslation('calendar');
  const navigate = useNavigate();
  return (
    <Card padding="sm">
      <ListRow
        icon={BarChart3}
        title={t(`report.${size}`)}
        description={t('report.body')}
        control="chevron"
        onClick={() => void navigate(`/reports/${size}/${period}`)}
      />
    </Card>
  );
}
