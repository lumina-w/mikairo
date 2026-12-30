import { Check } from 'lucide-react';
import { type FormEvent, type KeyboardEvent, type ReactNode, useId, useState } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Text } from '@/components/atoms/text/text';
import { ChipGroup } from '@/components/molecules/chip-group/chip-group';
import {
  FormField,
  type FormFieldCalendar,
  type FormFieldValidity,
} from '@/components/molecules/form-field/form-field';
import {
  NumberWithUnit,
  type NumberWithUnitValidity,
} from '@/components/molecules/number-with-unit/number-with-unit';
import {
  BottomSheet,
  type BottomSheetInline,
} from '@/components/organisms/bottom-sheet/bottom-sheet';

/** The most characters a log's note takes, as the API's `note`. */
export const LOG_NOTE_MAX_LENGTH = 280;

/** A moment of the day, as the API's `Moment`. */
export type LogSheetMoment = 'afternoon' | 'evening' | 'morning';

/**
 * What Save hands to the product: the fields of `POST /logs` the person chose. The product adds
 * the `id`, the habit, `source` (`manual`) and the timestamps, and turns each value into the
 * unit's base, such as kilometres into metres.
 */
export interface LogSheetLog {
  /** The extra value in the extra unit, or `null` when the person wrote none. */
  extraValue: number | null;
  /** The day of the log, as `YYYY-MM-DD`. */
  localDate: string;
  /** The moment of the day, or `null` for none. */
  moment: LogSheetMoment | null;
  /** The note, trimmed; an empty string when the person wrote none. */
  note: string;
  /** The value in the habit's unit. */
  value: number;
}

/** The texts of a number field, the value or the extra value, in the product's language. */
export interface LogSheetNumberField {
  /** The digits after the decimal separator, such as 2 for kilometres; 0 by default. */
  decimals?: number;
  /** The message for each way the number can fail, such as "Write a value". */
  errorMessages: Record<NumberWithUnitValidity, string>;
  /** What the person needs before typing, such as "How much you drank". */
  helper: string;
  /** The visible label, such as "Amount". */
  label: string;
  /** The highest number, such as 100 for a percentage; any number from 0 when left out. */
  max?: number;
  /** An example of the expected number, such as "250". */
  placeholder: string;
  /** The unit shown at the end of the field, such as "ml". */
  unit: string;
}

/** The texts and the choices of the moment, in the product's language. */
export interface LogSheetMomentField {
  /** The visible label, such as "Moment of the day". */
  label: string;
  /** The first chip, pressed while no moment is, such as "Any time". */
  noneLabel: string;
  /** The moments the habit offers (its `moments`), in the order they show. */
  options: readonly { label: string; value: LogSheetMoment }[];
}

/** Amounts the person can pick instead of typing, in the product's language. */
export interface LogSheetShortcutField {
  /** The visible label, such as "Shortcuts". */
  label: string;
  /**
   * The amounts, each with a label that says what it is: "Minimum (1500 ml)", or "Up to the
   * minimum (+1000 ml)" when it adds to what the day has. `value` is in the habit's unit and
   * unique within the group.
   */
  options: readonly { label: string; value: number }[];
}

/** The texts and calendar of the date field, in the product's language. */
export interface LogSheetDateField {
  /** The Calendar's labels and week start; its language and today come from the sheet. */
  calendar: Pick<FormFieldCalendar, 'labels' | 'weekStartDay'>;
  /** The message for each way the day can fail, such as "Pick a day from Dec 1 to today". */
  errorMessages: Partial<Record<FormFieldValidity, string>>;
  /** What the day means, such as "The day the log counts for". */
  helper: string;
  /** The visible label, such as "Day". */
  label: string;
  /**
   * Why a faded day of the Calendar cannot be chosen, such as "Pick a day from Dec 1 to today", shown in its
   * tooltip.
   */
  outOfRangeReason: string;
  /** The format shown while the field is empty, such as "dd/mm/yyyy". */
  placeholder: string;
}

/** The texts of the note field, in the product's language. */
export interface LogSheetNoteField {
  /** The accessible text of the counter, such as `(length, max) => \`${length} of ${max}\``. */
  counterLabel: (length: number, maxLength: number) => string;
  /** What the note is for, such as "Optional, for your own record". */
  helper: string;
  /** The visible label, such as "Note". */
  label: string;
  /** An example of a note, such as "With lunch". */
  placeholder: string;
}

/** Errors the server returned on a field (`400 validation_error`), shown under that field. */
export interface LogSheetErrors {
  /** The error of the day. */
  date?: string;
  /** The error of the extra value. */
  extraValue?: string;
  /** The error of the note. */
  note?: string;
  /** The error of the value. */
  value?: string;
}

/** Save runs while the log is written, or is blocked with a reason. */
export type LogSheetSaveProps =
  | {
      /** Blocks Save while it stays focusable; pair it with its reason. */
      saveDisabled?: false;
      /** Why the log cannot be saved now, such as "This habit is archived". */
      saveDisabledReason?: never;
      /** Shows a spinner on Save and blocks it while the log is written. */
      saving?: false;
      /** What is running, such as "Saving the log". */
      savingReason?: never;
    }
  | {
      saveDisabled: true;
      /** Why the log cannot be saved now, such as "This habit is archived". */
      saveDisabledReason: string;
      saving?: false;
      savingReason?: never;
    }
  | {
      saveDisabled?: false;
      saveDisabledReason?: never;
      /** Shows a spinner on Save and blocks it while the log is written. */
      saving: true;
      /** What is running, such as "Saving the log". */
      savingReason: string;
    };

export type LogSheetProps = LogSheetSaveProps & {
  /**
   * A Banner over the fields, such as the error of `day_already_logged`, `habit_archived` or
   * `habit_tracked_by_sessions`.
   */
  banner?: ReactNode;
  /** Names the action that closes without saving, such as "Cancel". */
  cancelLabel: string;
  /** The accessible name of the close button, such as "Close". */
  closeLabel: string;
  /**
   * The texts and calendar of the date field; without it the sheet asks for no day and logs the one
   * it starts on.
   */
  dateField?: LogSheetDateField;
  /** The day the sheet starts on; today by default. */
  defaultDate?: string;
  /** The extra value the sheet starts with, such as when editing a log. */
  defaultExtraValue?: number;
  /** The moment the sheet starts with; none by default. */
  defaultMoment?: LogSheetMoment;
  /** The note the sheet starts with, such as when editing a log. */
  defaultNote?: string;
  /** The value the sheet starts with, such as the serving or the log being edited. */
  defaultValue?: number;
  /** One sentence under the title, such as the habit's minimum and target. */
  description?: string;
  /** Errors the server returned on a field, shown under it. */
  errors?: LogSheetErrors;
  /** The texts of the extra value, for a habit with an extra unit; no field without it. */
  extraField?: LogSheetNumberField;
  /** The habit's first day, as `YYYY-MM-DD`: the earliest day of the date field. */
  firstDay?: string;
  /** Renders the sheet in place for documentation previews only; see BottomSheet. */
  inline?: BottomSheetInline;
  /** The latest day of the date field, as `YYYY-MM-DD`, such as today. */
  lastDay?: string;
  /**
   * What the day already has, under the title, such as a ListSection of LogRow with its actions;
   * leave it out while one of those logs is edited.
   */
  logged?: ReactNode;
  /** The log being edited; the fields start again from their defaults when it changes. */
  logId?: string;
  /** The BCP 47 locale of the numbers, the calendar and the dates, such as `es-CO`. */
  locale: string;
  /** The moments of the day, for a habit that has them (`moments`); no field without it. */
  momentField?: LogSheetMomentField;
  /** The texts of the note field. */
  noteField: LogSheetNoteField;
  /** Runs on Cancel, the X, Escape or a swipe; nothing is saved. */
  onClose: () => void;
  /**
   * Runs on Save, or on Enter in a field, once every field is valid, with the log to send. The
   * product queues it, updates Today at once and closes the sheet.
   */
  onSave: (log: LogSheetLog) => void;
  /** Whether the sheet is shown; the product owns this state. */
  open: boolean;
  /** Names the action that writes the log, such as "Save". */
  saveLabel: string;
  /**
   * Amounts that fill the value with one press, such as the minimum, the target or a 0. They are
   * of the day the sheet starts on, so they go while another day is chosen.
   */
  shortcutField?: LogSheetShortcutField;
  /**
   * How the day ends with the value typed, such as "With this one: 20 min", said under the value;
   * nothing while it is empty.
   */
  resultText?: (value: number) => string;
  /** What the sheet records, such as "Log Drink water". */
  title: string;
  /** Today as `YYYY-MM-DD` in the person's time zone, the day the sheet starts on by default. */
  today: string;
  /** The texts of the value field. */
  valueField: LogSheetNumberField;
};

/**
 * The sheet that logs a habit by hand: the value in the habit's unit, typed or picked from optional
 * shortcuts, an optional extra value in
 * its extra unit, an optional moment of the day, the day when it can be chosen, and an optional
 * note. Save checks the fields and hands the log to the product, which queues it
 * and updates Today at once, online or not.
 */
export function LogSheet({
  banner,
  cancelLabel,
  closeLabel,
  dateField,
  defaultDate,
  defaultExtraValue,
  defaultMoment,
  defaultNote = '',
  defaultValue,
  description,
  errors,
  extraField,
  firstDay,
  inline,
  lastDay,
  locale,
  logged,
  logId,
  momentField,
  noteField,
  onClose,
  onSave,
  open,
  resultText,
  saveDisabled,
  saveDisabledReason,
  saveLabel,
  saving,
  savingReason,
  shortcutField,
  title,
  today,
  valueField,
}: LogSheetProps) {
  const formId = useId();
  const startDate = defaultDate ?? today;

  const [value, setValue] = useState<number | null>(defaultValue ?? null);
  const [extraValue, setExtraValue] = useState<number | null>(defaultExtraValue ?? null);
  const [moment, setMoment] = useState<LogSheetMoment | null>(defaultMoment ?? null);
  const [date, setDate] = useState(startDate);
  const [note, setNote] = useState(defaultNote);
  // Each time the sheet opens, or takes another log, it starts again from its defaults.
  const [was, setWas] = useState({ open, logId });
  if (open !== was.open || logId !== was.logId) {
    setWas({ open, logId });
    if (open) {
      setValue(defaultValue ?? null);
      setExtraValue(defaultExtraValue ?? null);
      setMoment(defaultMoment ?? null);
      setDate(startDate);
      setNote(defaultNote);
    }
  }

  const blocked = saveDisabled
    ? { disabled: true as const, disabledReason: saveDisabledReason }
    : saving
      ? { loading: true as const, loadingReason: savingReason }
      : {};

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saveDisabled || saving) return;
    const form = event.currentTarget;
    // `checkValidity` fires `invalid` on each failing field, which then shows its own message.
    if (!form.checkValidity()) {
      const first = Array.from(form.elements).find(
        (element) => element instanceof HTMLInputElement && !element.validity.valid,
      );
      if (first instanceof HTMLElement) first.focus();
      return;
    }
    if (value === null) return;
    onSave({
      extraValue: extraField ? extraValue : null,
      localDate: date,
      moment: momentField ? moment : null,
      note: note.trim(),
      value,
    });
  };

  // Save sits in the footer, outside the form, so Enter in a field submits the form by hand.
  const submitOnEnter = (event: KeyboardEvent<HTMLFormElement>) => {
    if (
      event.key !== 'Enter' ||
      event.defaultPrevented ||
      event.nativeEvent.isComposing ||
      !(event.target instanceof HTMLInputElement)
    )
      return;
    event.preventDefault();
    event.currentTarget.requestSubmit();
  };

  return (
    <BottomSheet
      open={open}
      inline={inline}
      title={title}
      closeLabel={closeLabel}
      description={description}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button type="submit" form={formId} icon={Check} {...blocked}>
            {saveLabel}
          </Button>
        </>
      }
    >
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- delegates Enter from the form's own inputs, as implicit submission does */}
      <form
        id={formId}
        noValidate
        onSubmit={submit}
        onKeyDown={submitOnEnter}
        className="flex flex-col gap-4 pb-1"
      >
        {banner}
        {logged}
        <NumberWithUnit
          label={valueField.label}
          helper={valueField.helper}
          placeholder={valueField.placeholder}
          errorMessages={valueField.errorMessages}
          error={errors?.value}
          unit={valueField.unit}
          decimals={valueField.decimals}
          locale={locale}
          min={0}
          max={valueField.max}
          required
          value={value}
          onValueChange={setValue}
        />
        {resultText && date === startDate && (
          <Text as="p" role="status" variant="bodySm" tone="muted">
            {value === null ? '' : resultText(value)}
          </Text>
        )}
        {shortcutField && date === startDate && (
          <ChipGroup
            label={shortcutField.label}
            options={shortcutField.options.map((option) => ({
              label: option.label,
              value: String(option.value),
            }))}
            value={value === null ? null : String(value)}
            onValueChange={(next) => setValue(next === null ? null : Number(next))}
          />
        )}
        {extraField && (
          <NumberWithUnit
            label={extraField.label}
            helper={extraField.helper}
            placeholder={extraField.placeholder}
            errorMessages={extraField.errorMessages}
            error={errors?.extraValue}
            unit={extraField.unit}
            decimals={extraField.decimals}
            locale={locale}
            min={0}
            max={extraField.max}
            value={extraValue}
            onValueChange={setExtraValue}
          />
        )}
        {momentField && (
          <ChipGroup
            label={momentField.label}
            allLabel={momentField.noneLabel}
            options={momentField.options}
            value={moment}
            onValueChange={(next) => setMoment(next as LogSheetMoment | null)}
          />
        )}
        {dateField && (
          <FormField
            type="date"
            label={dateField.label}
            helper={dateField.helper}
            placeholder={dateField.placeholder}
            errorMessages={dateField.errorMessages}
            error={errors?.date}
            calendar={{ ...dateField.calendar, locale, today }}
            min={firstDay}
            max={lastDay}
            outOfRangeReason={dateField.outOfRangeReason}
            required
            value={date}
            onChange={(event) => setDate(event.currentTarget.value)}
          />
        )}
        <FormField
          type="multiline"
          label={noteField.label}
          helper={noteField.helper}
          placeholder={noteField.placeholder}
          counterLabel={noteField.counterLabel}
          maxLength={LOG_NOTE_MAX_LENGTH}
          errorMessages={{}}
          error={errors?.note}
          rows={2}
          value={note}
          onChange={(event) => setNote(event.currentTarget.value)}
        />
      </form>
    </BottomSheet>
  );
}
