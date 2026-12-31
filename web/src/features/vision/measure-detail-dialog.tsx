import { ListRow, Pagination, ReadingRow, Stack, Text } from '@mikairo/ui';
import { CalendarDays, Plus, Ruler, Target } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { metricFormat, unitScale, useUnitLabel } from '@/features/goals/goal-metric-format';
import { DetailDialog, DetailPanel } from '@/features/today/detail/detail-dialog';
import type { TodayMeasure } from '@/features/vision/measure-writes';
import { useMeasureDetail } from '@/features/vision/use-measure-detail';
import { useVisionText } from '@/features/vision/vision-format';
import { usePages } from '@/shared/hooks/use-pages';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';

/** Six a page, as every history in a dialog. */
const PAGE_SIZE = 6;
const longDay = { day: 'numeric', month: 'long', year: 'numeric' } as const;

/**
 * The detail of a measure of Today (flow 27, decision 9): where it comes from, its value, target
 * and deadline, and the values entered so far. A mistaken value is taken out in its objective.
 */
export function MeasureDetailDialog({
  measure,
  today,
  closedReason,
  onRecord,
  onClose,
}: {
  measure: TodayMeasure;
  today: LocalDate;
  /** Why it takes no value: the day on screen is not today. */
  closedReason?: string | undefined;
  /** Opens the sheet that takes a value, once the detail is closed. */
  onRecord: () => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['vision', 'goals', 'today']);
  const locale = i18n.language;
  const { amount } = useVisionText();
  const unit = useUnitLabel()(measure);
  const { deadline, history } = useMeasureDetail(measure.objective, today);
  const { shown, pagination } = usePages(history.data, PAGE_SIZE, t('values.historyPages'));
  const day = (date: LocalDate) => formatLocalDate(date, locale, longDay);
  return (
    <DetailDialog
      title={measure.title}
      path={[{ label: t('title'), to: '/vision' }]}
      detailTo={`/vision/objectives/${measure.objective}`}
      detailLabel={t('measures.detail.objective')}
      action={{
        label: t('measures.record'),
        icon: Plus,
        disabledReason: closedReason,
        onSelect: onRecord,
      }}
      onClose={onClose}
      tabs={[
        {
          value: 'measure',
          label: t('values.title'),
          panel: (
            <Stack gap={3}>
              <Text tone="muted">{t('measures.detail.source')}</Text>
              <Stack gap={1}>
                <ListRow
                  icon={Ruler}
                  title={t('values.current')}
                  description={
                    measure.last_date
                      ? t('measures.detail.enteredOn', { date: day(measure.last_date) })
                      : t('measures.detail.starting')
                  }
                  value={amount(measure, measure.value)}
                />
                <ListRow
                  icon={Target}
                  title={t('goals:form.target')}
                  value={amount(measure, measure.target)}
                />
                <DetailPanel
                  loading={deadline.loading}
                  error={deadline.error}
                  onRetry={deadline.refetch}
                >
                  {deadline.data ? (
                    <ListRow
                      icon={CalendarDays}
                      title={t('form.deadline')}
                      value={day(deadline.data)}
                    />
                  ) : null}
                </DetailPanel>
              </Stack>
            </Stack>
          ),
        },
        {
          value: 'history',
          label: t('today:detail.tabs.history'),
          panel: (
            <DetailPanel loading={history.loading} error={history.error} onRetry={history.refetch}>
              {history.partial && !history.error ? (
                <Text tone="muted">{t('measures.detail.partial')}</Text>
              ) : null}
              {shown.length > 0 ? (
                <Stack as="ul" gap={1} aria-label={t('values.history')}>
                  {shown.map((reading, index) => (
                    <ReadingRow
                      key={reading.id}
                      as="li"
                      divider={index > 0}
                      date={reading.local_date}
                      dateFormat={longDay}
                      locale={locale}
                      value={reading.value / unitScale(measure)}
                      numberFormat={metricFormat(measure)}
                      {...(unit ? { unit } : {})}
                      {...(reading.note ? { note: reading.note } : {})}
                    />
                  ))}
                </Stack>
              ) : history.partial ? null : (
                <Text tone="muted">{t('measures.detail.empty')}</Text>
              )}
              <Pagination {...pagination} />
            </DetailPanel>
          ),
        },
      ]}
    />
  );
}
