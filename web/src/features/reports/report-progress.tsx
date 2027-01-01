import { Text, TrendLine } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { GROUP_MINIMUM } from '@/features/calendar/period-model';
import { filtered, hasFilters, type ReportFilters } from '@/features/reports/r29-group';
import { GuideText, ReportCard } from '@/features/reports/report-card';
import { quarterParts, yearOf } from '@/features/reports/report-periods';
import { closedUpTo, pointsBetween } from '@/features/reports/report-view';
import {
  type Report,
  type ReportHorizon,
  type ReportListItem,
  usePreviousReport,
} from '@/features/reports/use-reports';
import { PHONE_QUERY, useMediaQuery } from '@/shared/hooks/use-media-query';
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
  const phone = useMediaQuery(PHONE_QUERY);
  const { horizon } = report;
  const active = hasFilters(filters);
  const last = report.in_progress ? null : report.period_start;
  const trend = closedUpTo(reports, last, TREND_PERIODS);
  // The list only brings the summary of every habit: a filter needs the whole report before.
  const previous = usePreviousReport(report, reports, { enabled: active });
  const before = previous.start;

  const now = active
    ? filtered(report.payload, filters).summary.compliance_pct
    : report.payload.summary.compliance_pct;
  const then = active
    ? previous.report && filtered(previous.report.payload, filters).summary.compliance_pct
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

  const percentText = (percent: number) => formatPercent(percent / 100, locale);
  const minimum = percentText(GROUP_MINIMUM);
  /** What the bubble says of a period: its result, against the minimum and the one before. */
  const detailOf = (start: LocalDate, compliance: number, index: number) => {
    const earlier = trend[index - 1];
    const change = earlier && pointsBetween(earlier.compliance, compliance);
    return {
      title: labelOf(start),
      lines: [
        t('habits.compliance', { percent: percentText(compliance) }),
        compliance >= GROUP_MINIMUM
          ? t('progress.minimumMet', { percent: minimum })
          : t('progress.underMinimum', {
              // 89.6 reads as 90, yet it is under the minimum.
              count: Math.max(1, pointsBetween(compliance, GROUP_MINIMUM)),
            }),
        ...(change === undefined
          ? []
          : change === 0
            ? [t('summary.same')]
            : [t(change > 0 ? 'summary.up' : 'summary.down', { count: Math.abs(change) })]),
      ],
    };
  };

  return (
    <ReportCard
      title={t('progress.title')}
      {...(drawn
        ? {
            description: t('progress.description', { percent: minimum }),
            info: {
              label: t('progress.guide.title'),
              content: (
                <GuideText
                  lines={[
                    t('progress.guide.points', { count: TREND_PERIODS }),
                    t('progress.guide.minimum', { percent: minimum }),
                  ]}
                />
              ),
            },
          }
        : {})}
    >
      {compared === null ? null : <Text>{compared}</Text>}
      {drawn ? (
        <TrendLine
          label={t('progress.trend')}
          max={100}
          // Twelve names do not fit in a row, and fewer do on a phone.
          labelEvery={Math.ceil(trend.length / (phone ? 3 : 6))}
          points={trend.map(({ start, compliance }, index) => ({
            label: shortLabel(horizon, start),
            value: compliance,
            text: percentText(compliance),
            detail: detailOf(start, compliance, index),
          }))}
          scale={[0, 50, 100].map((value) => ({ value, label: percentText(value) }))}
          guides={[
            {
              label: t('minimum.of', { percent: minimum }),
              value: GROUP_MINIMUM,
              text: minimum,
              onAxis: true,
            },
          ]}
          tableHeaders={{ period: t('extra.period'), value: t('summary.compliance') }}
        />
      ) : null}
    </ReportCard>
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
