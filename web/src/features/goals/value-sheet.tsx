import { Banner, ReadingSheet, type ReadingSheetSaveProps } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { unitScale, useUnitLabel } from '@/features/goals/goal-metric-format';
import type { GoalMetric } from '@/features/goals/use-goals';
import { formatLocalDate, type LocalDate, type WeekStartDay } from '@/shared/lib/dates';

/** What the value is of: a metric of a goal or an objective of the vision, with its days. */
type Recorded = Pick<GoalMetric, 'currency' | 'current_value' | 'target' | 'title' | 'unit'> & {
  minimum?: number;
  first_day: LocalDate;
  deadline: LocalDate;
};

export interface RecordedValue {
  localDate: LocalDate;
  value: number;
  note: string;
}

/** The sheet that takes the value of a day, one per day until the deadline (flow 14, step 2). */
export function ValueSheet({
  of,
  about,
  today,
  weekStartDay,
  saving,
  problem,
  onClose,
  onSave,
}: {
  of: Recorded;
  /** What the sheet says under its title; the minimum and the target by default. */
  about?: string;
  today: LocalDate;
  weekStartDay: WeekStartDay;
  saving: boolean;
  /** Why the value was not saved. */
  problem: string | undefined;
  onClose: () => void;
  onSave: (value: RecordedValue) => void;
}) {
  const { t, i18n } = useTranslation(['goals', 'habitForm']);
  const locale = i18n.language;
  const money = of.unit === 'money' ? (of.currency ?? 'cop').toUpperCase() : undefined;
  const unit = useUnitLabel()(of) ?? money;
  // The person writes whole units; US dollars are stored in cents.
  const scale = unitScale(of);
  const day = (date: LocalDate) =>
    formatLocalDate(date, locale, { day: 'numeric', month: 'short' });
  const range = t('detail.sheet.dateRange', {
    from: day(of.first_day),
    to: day(of.deadline < today ? of.deadline : today),
  });
  const saveState: ReadingSheetSaveProps = saving
    ? { saving: true, savingReason: t('detail.sheet.saving') }
    : {};
  return (
    <ReadingSheet
      open
      title={t('detail.sheet.title', { metric: of.title })}
      description={
        about ??
        t('detail.sheet.description', {
          minimum: (of.minimum ?? 0) / scale,
          target: of.target / scale,
        })
      }
      locale={locale}
      today={today}
      firstDay={of.first_day}
      deadline={of.deadline}
      {...(of.current_value === null ? {} : { defaultValue: Math.round(of.current_value / scale) })}
      saveLabel={t('detail.sheet.save')}
      cancelLabel={t('detail.sheet.cancel')}
      closeLabel={t('detail.sheet.close')}
      {...saveState}
      {...(problem
        ? {
            banner: (
              <Banner
                tone="error"
                title={t('form.failedTitle')}
                dismissLabel={t('dismiss')}
                action={null}
              >
                {problem}
              </Banner>
            ),
          }
        : {})}
      valueField={{
        label: t('detail.sheet.value'),
        helper: t('detail.sheet.valueHelper', {
          unit: unit ?? t(`form.units.${of.unit}`).toLowerCase(),
        }),
        placeholder: t('detail.sheet.valuePlaceholder'),
        unit: unit ?? (of.unit === 'percent' ? '%' : ''),
        ...(of.unit === 'percent' ? { max: 100 } : {}),
        errorMessages: {
          valueMissing: t('detail.sheet.valueMissing'),
          badInput: t('detail.sheet.valueBad'),
          rangeUnderflow: t('detail.sheet.valueLow'),
          rangeOverflow: t('detail.sheet.valueHigh'),
        },
      }}
      dateField={{
        label: t('detail.sheet.date'),
        helper: t('detail.sheet.dateHelper'),
        placeholder: t('detail.sheet.datePlaceholder'),
        calendar: {
          labels: t('habitForm:create.calendar', { returnObjects: true }) as never,
          weekStartDay,
        },
        outOfRangeReason: range,
        errorMessages: { valueMissing: range, rangeUnderflow: range, rangeOverflow: range },
      }}
      noteField={{
        label: t('detail.sheet.note'),
        helper: t('detail.sheet.noteHelper'),
        placeholder: t('detail.sheet.notePlaceholder'),
        counterLabel: (count, max) => t('form.counter', { count, max }),
      }}
      onClose={onClose}
      onSave={(reading) => onSave({ ...reading, value: reading.value * scale })}
    />
  );
}
