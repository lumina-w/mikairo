import { Card, Stack, Text, TrendLine } from '@mikairo/ui';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { filtered, hasFilters, type ReportFilters } from '@/features/reports/r29-group';
import { quarterParts, yearOf } from '@/features/reports/report-periods';
import { closedUpTo, pointsBetween } from '@/features/reports/report-view';
import {
  type Report,
  type ReportHorizon,
  type ReportListItem,
  useReport,
} from '@/features/reports/use-reports';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';
import { formatPercent } from '@/shared/lib/format';

/** How many closed reports the trend draws. */
const TREND_PERIODS = 12;

interface ReportProgressProps {
  report: Report;
  /** The stored reports of the horizon. */
  reports: readonly ReportListItem[];
  filters: ReportFilters;
  labelOf: (start: LocalDate) => string;
}

/** Whether the compliance goes up or down: against the report before, and over the last ones. */
export function ReportProgress({ report, reports, filters, labelOf }: ReportProgressProps) {
  const { t, i18n } = useTranslation('report');
  const locale = i18n.language;
  const titleId = useId();
  const { horizon } = report;
  const active = hasFilters(filters);
  const last = report.in_progress ? null : report.period_start;
  const trend = closedUpTo(reports, last, TREND_PERIODS);
  // The days ahead of an open period count as not met, so it is not compared (flow 17).
  const before = report.in_progress
    ? undefined
    : reports
        .map(({ period_start: start }) => start)
        .filter((start) => start < report.period_start)
        .sort()
        .at(-1);
  // The list only brings the summary of every habit: a filter needs the whole report before.
  const previous = useReport(horizon, before ?? null, {
    enabled: active && before !== undefined,
  });

  const now = active
    ? filtered(report.payload, filters).summary.compliance_pct
    : report.payload.summary.compliance_pct;
  const then = active
    ? previous.data && filtered(previous.data.payload, filters).summary.compliance_pct
    : reports.find(({ period_start: start }) => start === before)?.summary.compliance_pct;
  const comparison = () => {
    if (before === undefined || now === null || then === undefined || then === null) return null;
    const change = pointsBetween(then, now);
    const values = { count: Math.abs(change), period: labelOf(before) };
    if (change === 0) return t('progress.same', values);
    return change > 0 ? t('progress.up', values) : t('progress.down', values);
  };
  const compared = comparison();
  const drawn = !active && trend.length > 1;
  if (compared === null && !drawn) return null;

  return (
    <Card as="section" aria-labelledby={titleId}>
      <Stack gap={3}>
        <Text id={titleId} as="h2" variant="title">
          {t('progress.title')}
        </Text>
        {compared === null ? null : <Text>{compared}</Text>}
        {drawn ? (
          <TrendLine
            label={t('progress.trend')}
            max={100}
            points={trend.map(({ start, compliance }) => ({
              label: shortLabel(horizon, start),
              value: compliance,
              text: formatPercent(compliance / 100, locale),
            }))}
            tableHeaders={{ period: t('extra.period'), value: t('summary.compliance') }}
          />
        ) : null}
      </Stack>
    </Card>
  );

  function shortLabel(of: ReportHorizon, start: LocalDate): string {
    if (of === 'year') return String(yearOf(start));
    if (of === 'quarter') return t('period.quarter', quarterParts(start));
    return formatLocalDate(
      start,
      locale,
      of === 'week' ? { day: 'numeric', month: 'short' } : { month: 'short' },
    ).replace('.', '');
  }
}
