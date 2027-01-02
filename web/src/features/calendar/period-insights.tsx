import {
  BarList,
  Card,
  InfoPopover,
  type InfoPopoverProps,
  KpiCard,
  ListRow,
  Stack,
  Text,
  TrendLine,
} from '@mikairo/ui';
import { BarChart3, CalendarCheck, ShieldCheck, Target } from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { PatternGuide, SummaryGuide, TrendGuide } from '@/features/calendar/calculation-guide';
import {
  addCounts,
  byArea,
  byWeekday,
  type CalendarTrend,
  changeInPoints,
  countPeriod,
  daysMet,
  GROUP_MINIMUM,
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
import { PHONE_QUERY, useMediaQuery } from '@/shared/hooks/use-media-query';
import { formatLocalDate, type LocalDate, weekRangeParts } from '@/shared/lib/dates';
import { capitalizeFirst, formatPercent } from '@/shared/lib/format';
import { areaColor } from '@/shared/lib/life-areas';

const KINDS = ['build', 'quit'] as const;
const KIND_ICON = { build: Target, quit: ShieldCheck } as const;

/** How the period goes at a glance: each kind against the same days of the one before, and days met. */
export function PeriodSummary({
  size,
  lines,
  trend,
  includes,
  current,
  today,
}: {
  size: PeriodSize;
  /** Whether it is the week or the month of today. */
  current: boolean;
  lines: readonly PeriodLine[];
  /** Left out while it loads or when it fails: the summary stands without the comparison. */
  trend: CalendarTrend | undefined;
  includes: (habit: HabitSummary) => boolean;
  today: LocalDate;
}) {
  const { t, i18n } = useTranslation('calendar');
  const locale = i18n.language;
  // Side by side the cards share the width; on a phone each takes the whole row.
  const phone = useMediaQuery(PHONE_QUERY);
  const changeOf = (kind: Kind) => {
    if (!trend) return {};
    const habits = trend.habits.filter(({ habit }) => kindOf(habit) === kind && includes(habit));
    const change = changeInPoints(
      countPeriod(ofKind(lines, kind)),
      addCounts(habits.map(({ comparison }) => comparison)),
    );
    if (change === null) return { delta: t('summary.none') };
    const names = { count: Math.abs(change), period: t(`summary.${size}Before`) };
    if (change === 0) return { delta: t('summary.same', names) };
    return change > 0
      ? { delta: t('summary.up', names), deltaTone: 'improvement' as const }
      : { delta: t('summary.down', names), deltaTone: 'risk' as const };
  };
  const infoOf = (card: Kind | 'daysMet') => ({
    label: t(`summary.guide.${card}.title`),
    content: <SummaryGuide size={size} card={card} />,
    width: 'lg' as const,
  });
  const days = daysMet(lines, today);
  const cards = KINDS.flatMap((kind) => {
    const value = share(countPeriod(ofKind(lines, kind)));
    return value === null
      ? []
      : [
          <KpiCard
            key={kind}
            icon={KIND_ICON[kind]}
            iconTone="action"
            fill={!phone}
            label={t(`summary.${kind}`)}
            info={infoOf(kind)}
            locale={locale}
            value={value}
            numberFormat={{ style: 'percent', maximumFractionDigits: 0 }}
            {...changeOf(kind)}
          />,
        ];
  });
  if (cards.length === 0) return null;
  const title = t(current ? `summary.${size}Current` : `summary.${size}Title`);
  return (
    <Stack as="section" gap={3} aria-label={title}>
      <SectionTitle title={title} description={t(`summary.${size}Description`)} />
      <Stack direction={phone ? 'vertical' : 'horizontal'} gap={3}>
        {cards}
        {days.closed > 0 ? (
          <KpiCard
            icon={CalendarCheck}
            iconTone="reward"
            fill={!phone}
            label={t('summary.daysMet')}
            info={infoOf('daysMet')}
            locale={locale}
            value={days.met}
            delta={[
              t('summary.ofDays', { count: days.closed }),
              ...(days.perfect > 0 ? [t('summary.perfectDays', { count: days.perfect })] : []),
            ].join(', ')}
          />
        ) : null}
      </Stack>
    </Stack>
  );
}

/** The name of a section of the page and, under it, what the section shows. */
export function SectionTitle({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  /** What changes the section, at the end of its line, such as how it is shown. */
  action?: ReactNode;
}) {
  const heading = (
    <Text as="h2" variant="heading2">
      {title}
    </Text>
  );
  return (
    <Stack gap={1}>
      {action ? (
        <Stack direction="horizontal" justify="between" align="center" gap={3}>
          {heading}
          {action}
        </Stack>
      ) : (
        heading
      )}
      <Text as="p" tone="muted" variant="bodySm">
        {description}
      </Text>
    </Stack>
  );
}

function ChartCard({
  title,
  description,
  heading = 'h2',
  info,
  children,
}: {
  title: string;
  /** One line under the title: what the chart shows. */
  description: string;
  /** Explains the card: a button beside the title opens it. */
  info?: InfoPopoverProps;
  heading?: 'h2' | 'h3';
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <Card as="section" aria-labelledby={titleId}>
      <Stack gap={3}>
        <Stack gap={1}>
          <Stack direction="horizontal" gap={1} align="center">
            <Text as={heading} id={titleId} variant="title">
              {title}
            </Text>
            {info ? <InfoPopover {...info} /> : null}
          </Stack>
          <Text as="p" tone="muted" variant="bodySm">
            {description}
          </Text>
        </Stack>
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
  const { t, i18n } = useTranslation(['calendar', 'common']);
  const locale = i18n.language;
  const phone = useMediaQuery(PHONE_QUERY);
  if (!trend) return null;
  // Eight dates do not fit in a row: one of every two shows, or of every three on a phone.
  const labelEvery = size === 'month' ? 1 : phone ? 3 : 2;
  const percentText = (percent: number) => formatPercent(percent / 100, locale);
  const charts = KINDS.flatMap((kind) => {
    const counts = trendCounts(
      trend,
      trend.habits.filter(({ habit }) => kindOf(habit) === kind && includes(habit)),
    );
    const percents = counts.map((count) => percentOf(count));
    const nameOf = ({ start, end }: CalendarTrend['periods'][number]) =>
      size === 'week'
        ? t('common:header.weekRange', weekRangeParts(start, end, locale))
        : capitalizeFirst(
            formatLocalDate(start, locale, { month: 'long', year: 'numeric' }),
            locale,
          );
    /** What the bubble says of a period: its result, against the minimum and the one before. */
    const detailOf = (
      period: CalendarTrend['periods'][number],
      index: number,
      percent: number,
      text: string,
    ) => {
      const gap = percent - GROUP_MINIMUM;
      const before = percents[index - 1];
      const change = before == null ? undefined : percent - before;
      return {
        title: nameOf(period),
        lines: [
          text,
          gap < 0
            ? t('trend.underMinimum', { count: -gap })
            : t('trend.minimumMet', { percent: percentText(GROUP_MINIMUM) }),
          ...(change === undefined
            ? []
            : [
                t(change > 0 ? 'trend.up' : change < 0 ? 'trend.down' : 'trend.same', {
                  count: Math.abs(change),
                  period: t(`trend.${size}Before`),
                }),
              ]),
          ...(period.end >= today ? [t('trend.running')] : []),
        ],
      };
    };
    const points = trend.periods.map((period, index) => {
      const percent = percents[index] ?? null;
      const open = period.end >= today;
      const label = formatLocalDate(
        period.start,
        locale,
        size === 'week' ? { day: 'numeric', month: 'short' } : { month: 'short' },
      ).replace('.', '');
      // With no result it keeps its place and has no point: 0 % would read as a bad one.
      if (percent === null) {
        const empty = open ? 'trend.emptyRunning' : 'trend.empty';
        return {
          label,
          value: null,
          open,
          text: t(empty),
          detail: { title: t(`${empty}Title`, { period: nameOf(period) }), lines: [] },
        };
      }
      const text = t('trend.point', { ...counts[index], percent: percentText(percent) });
      return { label, value: percent, open, text, detail: detailOf(period, index, percent, text) };
    });
    return points.every(({ value }) => value === null)
      ? []
      : [
          <ChartCard
            key={kind}
            heading="h3"
            title={t(`trend.${kind}Title`)}
            description={t(`trend.${size}Chart`, { percent: percentText(GROUP_MINIMUM) })}
            info={{
              label: t(`trend.guide.${kind}`),
              content: <TrendGuide size={size} kind={kind} />,
              width: 'lg',
            }}
          >
            <TrendLine
              label={t(`trend.${kind}`)}
              labelEvery={labelEvery}
              max={100}
              points={points}
              scale={[0, 50, 100].map((value) => ({ value, label: percentText(value) }))}
              guides={[
                {
                  label: t('trend.minimum', { percent: percentText(GROUP_MINIMUM) }),
                  value: GROUP_MINIMUM,
                  text: percentText(GROUP_MINIMUM),
                  onAxis: true,
                },
              ]}
              tableHeaders={{ period: t('trend.period'), value: t('trend.value') }}
            />
          </ChartCard>,
        ];
  });
  if (charts.length === 0) return null;
  return (
    <Stack as="section" gap={3} aria-label={t(`trend.${size}`)}>
      <SectionTitle title={t(`trend.${size}`)} description={t(`trend.${size}Description`)} />
      <Stack gap={4} columns={charts.length > 1 ? 2 : 1}>
        {charts}
      </Stack>
    </Stack>
  );
}

/** Where the month goes well and where it slips: by day of the week and by life area. */
export function MonthPatterns({
  lines,
  closed,
}: {
  lines: readonly PeriodLine[];
  /** Whether the month is over, so a bar under the minimum can no longer reach it. */
  closed: boolean;
}) {
  const { t, i18n } = useTranslation(['calendar', 'common']);
  const locale = i18n.language;
  const tree = useLifeTree();
  const long = t('common:weekdays.long', { returnObjects: true }) as string[];
  const weekdays = byWeekday(lines).flatMap((counts, index) =>
    counts
      ? [
          {
            id: String(index),
            label: long[index] ?? '',
            value: percentOf(counts) ?? 0,
            minimum: GROUP_MINIMUM,
          },
        ]
      : [],
  );
  const areas = byArea(lines).map(({ area, counts }) => {
    const node = tree.data?.find(({ key }) => key === area);
    return {
      id: area,
      label: node ? nameIn(node, locale) : area,
      color: areaColor[area] ?? ('slate' as const),
      value: percentOf(counts) ?? 0,
      minimum: GROUP_MINIMUM,
    };
  });
  const infoOf = (pattern: 'weekday' | 'area') => ({
    label: t(`patterns.guide.${pattern}.title`),
    content: <PatternGuide pattern={pattern} />,
    width: 'lg' as const,
  });
  // A month of habits that only ask for some times has areas and no day of the week.
  if (areas.length === 0) return null;
  return (
    <Stack gap={4} columns={weekdays.length > 0 ? 2 : 1}>
      {weekdays.length > 0 ? (
        <ChartCard
          title={t('patterns.weekday')}
          description={t('patterns.weekdayDescription')}
          info={infoOf('weekday')}
        >
          <BarList
            label={t('patterns.weekday')}
            items={weekdays}
            locale={locale}
            period={closed ? 'closed' : 'open'}
            minimumHeader={t('patterns.minimum')}
            nameHeader={t('patterns.weekdayName')}
            valueHeader={t('patterns.value')}
          />
        </ChartCard>
      ) : null}
      <ChartCard
        title={t('patterns.area')}
        description={t('patterns.areaDescription')}
        info={infoOf('area')}
      >
        <BarList
          label={t('patterns.area')}
          items={areas}
          locale={locale}
          period={closed ? 'closed' : 'open'}
          minimumHeader={t('patterns.minimum')}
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
