import { useEffect, useState } from 'react';
import { Controller, type UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { useUnitLabel } from '@/features/habits/habit-form-helpers';
import {
  DEFAULT_LIMITS,
  isValidQuickAdd,
  usesCheckinLabels,
  usesQuickAdds,
  type HabitFormValues,
} from '@/features/habits/habit-form-schema';
import { useEnums } from '@/shared/api/enums';
import { parseDecimal } from '@/shared/lib/decimal';
import { formatNumber } from '@/shared/lib/format';
import { FieldLabel } from '@/shared/ui/atoms/field-label';
import { Inline } from '@/shared/ui/atoms/inline';
import { InlineError } from '@/shared/ui/atoms/inline-error';
import { Stack } from '@/shared/ui/atoms/stack';
import { SupportingText } from '@/shared/ui/atoms/supporting-text';
import { DayPicker } from '@/shared/ui/molecules/day-picker';
import { FieldGroup } from '@/shared/ui/molecules/field-group';
import { FormSection } from '@/shared/ui/molecules/form-section';
import { NumberWithUnit } from '@/shared/ui/molecules/number-with-unit';
import { SegmentedControl } from '@/shared/ui/molecules/segmented-control';
import { SelectField } from '@/shared/ui/molecules/select-field';
import { Stepper } from '@/shared/ui/molecules/stepper';
import { TextField } from '@/shared/ui/molecules/text-field';
import { AddTimeChip, TimeChip } from '@/shared/ui/molecules/time-chip';
import { CardGrid } from '@/shared/ui/templates/card-grid';

const UNITS = ['times', 'minutes', 'hours', 'liters', 'milliliters', 'grams', 'check'] as const;

/**
 * The rules of a habit (R2, R3, R4): unit, minimum, target and quick adds,
 * then the period (daily with its days, weekly or monthly with times per
 * period) and the check-ins per day. Shared by the habit form and the first
 * habit of the onboarding, so both offer every variant.
 */
export function HabitRulesFields({
  form,
  values,
}: {
  form: UseFormReturn<HabitFormValues>;
  values: HabitFormValues;
}) {
  const { t, i18n } = useTranslation(['habitForm', 'common']);
  const me = useMe();
  const enums = useEnums();
  const unitLabel = useUnitLabel();
  const labelMax = enums.data?.limits.checkin_label_max ?? DEFAULT_LIMITS.checkinLabelMax;
  const quickAddsMax = enums.data?.limits.quick_adds_max ?? DEFAULT_LIMITS.quickAddsMax;
  const { errors } = form.formState;
  const negative = values.kind === 'negative';
  const initial = form.formState.defaultValues;
  const [minText, setMinText] = useState(
    initial?.minimum == null ? '' : formatNumber(initial.minimum, i18n.language),
  );
  const [goalText, setGoalText] = useState(
    initial?.target == null ? '' : formatNumber(initial.target, i18n.language),
  );
  const [quickText, setQuickText] = useState('');
  const [quickError, setQuickError] = useState<string | null>(null);

  useEffect(() => {
    if (negative) form.setValue('unit', 'check');
  }, [negative, form]);

  const error = (name: keyof HabitFormValues, params: Record<string, unknown> = {}) => {
    const message = errors[name]?.message;
    return message ? t(`habitForm:errors.${message}`, params) : undefined;
  };
  const labelError = (index: number) => {
    const message = errors.checkin_labels?.[index]?.message;
    return message ? t(`habitForm:errors.${message}`, { max: labelMax }) : undefined;
  };
  const fmtQuick = (amount: number) =>
    `+${formatNumber(amount, i18n.language)} ${unitLabel(values.unit)}`.trim();
  const addQuick = () => {
    const amount = parseDecimal(quickText, i18n.language);
    if (!isValidQuickAdd(amount)) {
      setQuickError(t('habitForm:errors.quickAddInvalid'));
      return;
    }
    setQuickError(null);
    setQuickText('');
    if (values.quick_adds.includes(amount) || values.quick_adds.length >= quickAddsMax) return;
    form.setValue(
      'quick_adds',
      [...values.quick_adds, amount].sort((a, b) => a - b),
      { shouldValidate: true },
    );
  };

  return (
    <>
      <FormSection title={t('habitForm:measure.section')}>
        {negative ? (
          <SupportingText size="sm">{t('habitForm:negativeHelp')}</SupportingText>
        ) : (
          <>
            <SelectField
              label={t('habitForm:measure.unit')}
              options={UNITS.map((unit) => ({ value: unit, label: t(`habitForm:units.${unit}`) }))}
              {...form.register('unit')}
            />
            <Inline variant="grid">
              <NumberWithUnit
                label={t('habitForm:measure.min')}
                unit={unitLabel(values.unit)}
                value={minText}
                error={error('minimum')}
                onChange={(event) => setMinText(event.target.value)}
                onBlur={() =>
                  form.setValue('minimum', parseDecimal(minText, i18n.language), {
                    shouldValidate: true,
                  })
                }
              />
              <NumberWithUnit
                label={t('habitForm:measure.goal')}
                unit={unitLabel(values.unit)}
                value={goalText}
                error={error('target', { goal: goalText, min: minText })}
                onChange={(event) => setGoalText(event.target.value)}
                onBlur={() =>
                  form.setValue('target', parseDecimal(goalText, i18n.language), {
                    shouldValidate: true,
                  })
                }
              />
            </Inline>
            <SupportingText size="xs">{t('habitForm:measure.help')}</SupportingText>
            {usesQuickAdds(values) ? (
              <Stack gap="2">
                <FieldLabel>{t('habitForm:quickAdds.title')}</FieldLabel>
                {values.quick_adds.length > 0 ? (
                  <Inline variant="wrap">
                    {values.quick_adds.map((amount) => (
                      <TimeChip
                        key={amount}
                        icon={null}
                        time={fmtQuick(amount)}
                        removeLabel={t('habitForm:quickAdds.remove', { amount: fmtQuick(amount) })}
                        onRemove={() =>
                          form.setValue(
                            'quick_adds',
                            values.quick_adds.filter((value) => value !== amount),
                            { shouldValidate: true },
                          )
                        }
                      />
                    ))}
                  </Inline>
                ) : null}
                {values.quick_adds.length < quickAddsMax ? (
                  <Inline variant="end">
                    <NumberWithUnit
                      compactWidth
                      label={t('habitForm:quickAdds.value')}
                      unit={unitLabel(values.unit)}
                      value={quickText}
                      error={quickError ?? error('quick_adds', { max: quickAddsMax })}
                      onChange={(event) => setQuickText(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          addQuick();
                        }
                      }}
                    />
                    <AddTimeChip lifted label={t('habitForm:quickAdds.add')} onClick={addQuick} />
                  </Inline>
                ) : null}
                <SupportingText size="xs">
                  {t('habitForm:quickAdds.help', { count: quickAddsMax })}
                </SupportingText>
              </Stack>
            ) : null}
          </>
        )}
      </FormSection>
      <FormSection title={t('habitForm:frequency.section')}>
        <Controller
          control={form.control}
          name="frequency"
          render={({ field }) => (
            <SegmentedControl
              label={t('habitForm:frequency.section')}
              value={field.value}
              onChange={field.onChange}
              options={[
                { value: 'daily', label: t('habitForm:frequency.daily') },
                { value: 'weekly', label: t('habitForm:frequency.weekly') },
                { value: 'monthly', label: t('habitForm:frequency.monthly') },
              ]}
            />
          )}
        />
        {values.frequency === 'daily' ? (
          <Stack gap="1.5">
            <FieldLabel>{t('habitForm:frequency.specificDays')}</FieldLabel>
            <Controller
              control={form.control}
              name="schedule_days"
              render={({ field }) => (
                <DayPicker
                  label={t('habitForm:frequency.specificDays')}
                  value={field.value}
                  onChange={field.onChange}
                  weekStartDay={me.data?.week_start_day ?? 0}
                />
              )}
            />
            {error('schedule_days') ? <InlineError>{error('schedule_days')}</InlineError> : null}
          </Stack>
        ) : negative ? null : (
          <Stack gap="1.5">
            <FieldLabel>{t('habitForm:frequency.timesPerPeriod')}</FieldLabel>
            <Controller
              control={form.control}
              name="times_per_period"
              render={({ field }) => (
                <Stepper
                  value={field.value}
                  step={1}
                  min={1}
                  max={values.frequency === 'weekly' ? 7 : 31}
                  decreaseLabel="−1"
                  increaseLabel="+1"
                  onChange={field.onChange}
                />
              )}
            />
          </Stack>
        )}
        {!negative && values.unit === 'check' ? (
          <Stack gap="1.5">
            <FieldLabel>{t('habitForm:frequency.logsPerDay')}</FieldLabel>
            <Controller
              control={form.control}
              name="checkins_per_day"
              render={({ field }) => (
                <Stepper
                  value={field.value}
                  step={1}
                  min={1}
                  max={10}
                  decreaseLabel="−1"
                  increaseLabel="+1"
                  onChange={field.onChange}
                />
              )}
            />
          </Stack>
        ) : null}
        {usesCheckinLabels(values) ? (
          <FieldGroup variant="compact" legend={t('habitForm:labels.title')}>
            <CardGrid variant="form">
              {Array.from({ length: values.checkins_per_day }, (_, index) => (
                <TextField
                  key={index}
                  label={t('habitForm:labels.item', { number: index + 1 })}
                  placeholder={String(index + 1)}
                  maxLength={labelMax}
                  value={values.checkin_labels[index] ?? ''}
                  error={labelError(index)}
                  onChange={(event) => {
                    const next = Array.from(
                      { length: Math.max(values.checkin_labels.length, index + 1) },
                      (_, i) => values.checkin_labels[i] ?? '',
                    );
                    next[index] = event.target.value;
                    form.setValue('checkin_labels', next, { shouldValidate: true });
                  }}
                />
              ))}
            </CardGrid>
            <SupportingText size="xs">{t('habitForm:labels.help')}</SupportingText>
          </FieldGroup>
        ) : null}
      </FormSection>
    </>
  );
}
