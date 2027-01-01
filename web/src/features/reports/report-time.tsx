import { KpiCard, PlannedVsLogged, type PlannedVsLoggedProps, Stack } from '@mikairo/ui';
import { CalendarClock, Percent, Timer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ReportCard } from '@/features/reports/report-card';
import { PHONE_QUERY, useMediaQuery } from '@/shared/hooks/use-media-query';

/** Under an hour in minutes and from an hour in hours, as the bars under it. */
function timeFigure(minutes: number) {
  const short = minutes < 60;
  return {
    value: short ? minutes : minutes / 60,
    numberFormat: {
      style: 'unit',
      unit: short ? 'minute' : 'hour',
      unitDisplay: 'short',
      maximumFractionDigits: short ? 0 : 1,
    } as const,
  };
}

/** The whole time of the chosen habits: focused, scheduled and the share between them. */
export function TimeTotals({ focused, scheduled }: { focused: number; scheduled: number }) {
  const { t, i18n } = useTranslation('report');
  const phone = useMediaQuery(PHONE_QUERY);
  const shared = { iconTone: 'action', fill: !phone, locale: i18n.language } as const;
  return (
    <Stack direction={phone ? 'vertical' : 'horizontal'} gap={3}>
      <KpiCard {...shared} icon={Timer} label={t('time.focused')} {...timeFigure(focused)} />
      <KpiCard
        {...shared}
        icon={CalendarClock}
        label={t('time.scheduled')}
        {...timeFigure(scheduled)}
      />
      {scheduled > 0 ? (
        <KpiCard
          {...shared}
          icon={Percent}
          label={t('time.percent')}
          value={focused / scheduled}
          numberFormat={{ style: 'percent', maximumFractionDigits: 0 }}
          delta={t('time.percentDetail')}
        />
      ) : null}
    </Stack>
  );
}

/** The focused against the scheduled time of some habits or branches. */
export function TimeCard({
  title,
  ...chart
}: { title: string } & Pick<PlannedVsLoggedProps, 'items' | 'label' | 'locale' | 'nameHeader'>) {
  const { t } = useTranslation('report');
  return (
    <ReportCard title={title} heading="h3">
      <PlannedVsLogged
        {...chart}
        focusedLabel={t('time.focused')}
        scheduledLabel={t('time.scheduled')}
        valueText={(focused, scheduled) => t('time.value', { focused, scheduled })}
      />
    </ReportCard>
  );
}
