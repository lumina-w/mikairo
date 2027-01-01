import {
  Card,
  InfoPopover,
  KpiCard,
  Stack,
  StatusPill,
  type StatusPillTone,
  Text,
} from '@mikairo/ui';
import {
  CircleCheck,
  CircleX,
  Hourglass,
  ListChecks,
  type LucideIcon,
  ShieldCheck,
  Target,
  Trophy,
} from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import {
  filtered,
  type GroupResult,
  groupOf,
  hasFilters,
  type ReportFilters,
  type ReportHabit,
} from '@/features/reports/r29-group';
import { GuideText } from '@/features/reports/report-card';
import { resultKey } from '@/features/reports/report-organize';
import { pointsBetween } from '@/features/reports/report-view';
import {
  type Report,
  type ReportListItem,
  usePreviousReport,
} from '@/features/reports/use-reports';
import { PHONE_QUERY, useMediaQuery } from '@/shared/hooks/use-media-query';
import { formatNumber, formatPercent } from '@/shared/lib/format';

const POLARITIES = ['build', 'quit'] as const;
type Polarity = (typeof POLARITIES)[number];
const POLARITY_ICON = { build: Target, quit: ShieldCheck } as const;

const RESULT_PILL: Record<
  NonNullable<GroupResult['result']> | 'pending',
  { icon: LucideIcon; tone: StatusPillTone }
> = {
  approved_target: { icon: Trophy, tone: 'gold' },
  approved: { icon: CircleCheck, tone: 'success' },
  failed: { icon: CircleX, tone: 'danger' },
  pending: { icon: Hourglass, tone: 'warning' },
};

const shareOf = (habits: readonly ReportHabit[], polarity: Polarity) =>
  groupOf(habits.filter((line) => line.polarity === polarity)).compliance_pct;

/** The result of the group, each type of habit against the period before, and the other figures. */
export function ReportSummary({
  report,
  reports,
  filters,
  result,
}: {
  report: Report;
  /** The stored reports of the horizon, to find the one before. */
  reports: readonly ReportListItem[];
  filters: ReportFilters;
  /** The result of the chosen habits; with nothing due there is no summary. */
  result: NonNullable<GroupResult['result']>;
}) {
  const { t, i18n } = useTranslation('report');
  const locale = i18n.language;
  const titleId = useId();
  const phone = useMediaQuery(PHONE_QUERY);
  const previous = usePreviousReport(report, reports);
  const { payload } = report;
  const active = hasFilters(filters);
  const { habits, summary } = filtered(payload, filters);
  const before = previous.report && filtered(previous.report.payload, filters).habits;
  const shown = resultKey(result, report.in_progress);

  const infoOf = (guide: 'average' | 'build' | 'compliance' | 'habits' | 'quit') => ({
    label: t(`summary.guide.${guide}.title`),
    content: <GuideText lines={[t(`summary.guide.${guide}.text`)]} />,
  });
  // While the report before loads, or when it fails, the cards stand without the comparison.
  const changeOf = (polarity: Polarity, now: number) => {
    if (!before) return {};
    const then = shareOf(before, polarity);
    if (then === null) return { delta: t('summary.noComparison') };
    const change = pointsBetween(then, now);
    const count = Math.abs(change);
    if (change === 0) return { delta: t('summary.same') };
    return change > 0
      ? { delta: t('summary.up', { count }), deltaTone: 'improvement' as const }
      : { delta: t('summary.down', { count }), deltaTone: 'risk' as const };
  };
  const percent = (value: number | null) => formatPercent((value ?? 0) / 100, locale);
  const figure = (label: string, value: number) =>
    t('summary.figure', { label, value: formatNumber(value, locale) });

  return (
    <Stack gap={3}>
      <Card as="section" aria-labelledby={titleId}>
        <Stack gap={3}>
          <Stack direction="horizontal" gap={1} align="center">
            <StatusPill {...RESULT_PILL[shown]}>{t(`result.${shown}`)}</StatusPill>
            <InfoPopover
              label={t('summary.guide.result.title')}
              content={
                <GuideText
                  lines={[
                    t('summary.guide.result.approved'),
                    t('summary.guide.result.approved_target'),
                    report.in_progress
                      ? t('summary.guide.result.pending')
                      : t('summary.guide.result.failed'),
                  ]}
                />
              }
            />
          </Stack>
          <Stack gap={1}>
            <Text id={titleId} as="h2" variant="heading3">
              {active ? t('summary.titleFiltered') : t('summary.title')}
            </Text>
            <Text variant="bodySm" tone="muted">
              {t('summary.description')}
            </Text>
          </Stack>
          <Stack gap={1}>
            <Stack direction="horizontal" gap={1} align="center">
              <Text variant="title">
                {t('habits.compliance', { percent: percent(summary.compliance_pct) })}
              </Text>
              <InfoPopover {...infoOf('compliance')} />
            </Stack>
            <Text variant="bodySm" tone="muted">
              {t('summary.complianceDetail', {
                met: summary.met,
                due: summary.due,
                required: summary.required,
              })}
            </Text>
            <Stack direction="horizontal" gap={1} align="center">
              <Text variant="bodySm" tone="muted">
                {t('summary.figure', {
                  label: t('summary.average'),
                  value: percent(summary.average_pct),
                })}
              </Text>
              <InfoPopover {...infoOf('average')} />
            </Stack>
          </Stack>
        </Stack>
      </Card>
      <Stack direction={phone ? 'vertical' : 'horizontal'} gap={3}>
        {POLARITIES.map((polarity) => {
          const value = shareOf(habits, polarity);
          return value === null ? null : (
            <KpiCard
              key={polarity}
              icon={POLARITY_ICON[polarity]}
              iconTone="action"
              fill={!phone}
              label={t(`filters.${polarity}`)}
              info={infoOf(polarity)}
              locale={locale}
              value={value / 100}
              numberFormat={{ style: 'percent', maximumFractionDigits: 0 }}
              {...changeOf(polarity, value)}
            />
          );
        })}
        <KpiCard
          icon={ListChecks}
          iconTone="reward"
          fill={!phone}
          label={t('summary.habits')}
          info={infoOf('habits')}
          locale={locale}
          value={summary.habits_approved}
          delta={t('summary.habitsDetail', { count: summary.habits })}
        />
      </Stack>
      <Text variant="bodySm" tone="muted">
        {[
          figure(t('summary.coins'), active ? summary.coins : payload.coins.earned),
          figure(t('summary.freezes'), active ? summary.freezes_used : payload.coins.freezes_used),
          figure(t('summary.bestStreak'), summary.best_streak),
        ].join(' · ')}
      </Text>
    </Stack>
  );
}
