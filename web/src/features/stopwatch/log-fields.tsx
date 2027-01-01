import { ChipGroup, FormField, NumberWithUnit, StepDialogFields } from '@mikairo/ui';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { asksAmount } from '@/features/stopwatch/stopwatch-time';
import type { components } from '@/shared/api/schema.gen';

type Habit = components['schemas']['Habit'];
type Moment = components['schemas']['Moment'];

/**
 * What a timed log takes besides its minutes (flow 09): the amount when the minutes are the
 * extra unit, the moment of a repeatable habit and a note.
 */
export function LogFields({
  habit,
  minutes,
  value,
  moment,
  note,
  onValueChange,
  onMomentChange,
  onNoteChange,
}: {
  habit: Habit;
  /** The field of the minutes, side by side with the amount; left out where they go elsewhere. */
  minutes?: ReactNode;
  value: number | null;
  moment: Moment | null;
  note: string;
  onValueChange: (value: number | null) => void;
  onMomentChange: (moment: Moment | null) => void;
  onNoteChange: (note: string) => void;
}) {
  const { t, i18n } = useTranslation('stopwatch');
  const locale = i18n.language;
  const amount = asksAmount(habit) ? (
    <NumberWithUnit
      label={t('stopSheet.value')}
      helper={t('stopSheet.valueHelper')}
      placeholder={t('stopSheet.valuePlaceholder')}
      unit={t(`onboarding:firstHabit.units.${habit.unit}.short`)}
      locale={locale}
      decimals={0}
      min={0}
      required
      value={value}
      onValueChange={onValueChange}
      errorMessages={{
        valueMissing: t('stopSheet.valueMissing'),
        badInput: t('stopSheet.valueMissing'),
        rangeUnderflow: t('stopSheet.valueMissing'),
        rangeOverflow: t('stopSheet.valueMissing'),
      }}
    />
  ) : null;
  return (
    <>
      {minutes ? (
        <StepDialogFields>
          {minutes}
          {amount}
        </StepDialogFields>
      ) : (
        amount
      )}
      {habit.repeatable && habit.moments?.length ? (
        <ChipGroup
          label={t('stopSheet.moment')}
          value={moment}
          onValueChange={(next) => onMomentChange(next as Moment | null)}
          options={habit.moments.map((item) => ({
            value: item,
            label: t(`today:card.segments.${item}`),
          }))}
        />
      ) : null}
      <FormField
        type="multiline"
        label={t('stopSheet.note')}
        helper={t('stopSheet.noteHelper')}
        placeholder={t('stopSheet.notePlaceholder')}
        maxLength={280}
        counterLabel={(length, max) => t('stopSheet.noteCounter', { length, max })}
        errorMessages={{ valueMissing: t('stopSheet.required') }}
        value={note}
        onChange={(event) => onNoteChange(event.target.value)}
      />
    </>
  );
}
