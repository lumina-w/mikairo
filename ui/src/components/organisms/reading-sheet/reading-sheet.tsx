import { Check } from 'lucide-react';
import { type FormEvent, type KeyboardEvent, type ReactNode, useId, useState } from 'react';
import { Button } from '@/components/atoms/button/button';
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

/** The most characters a reading's note takes, as the API's `note`. */
export const READING_NOTE_MAX_LENGTH = 280;

/** What Save hands to the product: the body of `POST /goal-metrics/{id}/readings`. */
export interface ReadingSheetReading {
  /** The day of the value, as `YYYY-MM-DD`. */
  localDate: string;
  /** The note, trimmed; an empty string when the person wrote none. */
  note: string;
  /** The value in the metric's unit, a whole number from 0. */
  value: number;
}

/** The texts of the value field, in the product's language. */
export interface ReadingSheetValueField {
  /** The message for each way the value can fail, such as "Write a value". */
  errorMessages: Record<NumberWithUnitValidity, string>;
  /** What the person needs before typing, such as "Your weight that morning". */
  helper: string;
  /** The visible label, such as "Value". */
  label: string;
  /** The highest value, such as 100 for a percentage; any value from 0 when left out. */
  max?: number;
  /** An example of the expected value, such as "72". */
  placeholder: string;
  /** The metric's unit shown at the end of the field, such as "kg". */
  unit: string;
}

/** The texts and calendar of the date field, in the product's language. */
export interface ReadingSheetDateField {
  /** The Calendar's labels and week start; its language and today come from the sheet. */
  calendar: Pick<FormFieldCalendar, 'labels' | 'weekStartDay'>;
  /**
   * The message for each way the day can fail, such as "Pick a day from 1 Dec to today" for
   * `rangeUnderflow` and `rangeOverflow`.
   */
  errorMessages: Partial<Record<FormFieldValidity, string>>;
  /** What the day means, such as "One value per day: a new one replaces that day's". */
  helper: string;
  /** The visible label, such as "Day". */
  label: string;
  /**
   * Why a faded day of the Calendar cannot be chosen, such as "Pick a day from 1 Dec to today", shown in its
   * tooltip.
   */
  outOfRangeReason: string;
  /** The format shown while the field is empty, such as "dd/mm/yyyy". */
  placeholder: string;
}

/** The texts of the note field, in the product's language. */
export interface ReadingSheetNoteField {
  /** The accessible text of the counter, such as `(length, max) => \`${length} of ${max}\``. */
  counterLabel: (length: number, maxLength: number) => string;
  /** What the note is for, such as "Optional, for your own record". */
  helper: string;
  /** The visible label, such as "Note". */
  label: string;
  /** An example of a note, such as "After the holidays". */
  placeholder: string;
}

/** Errors the server returned on a field (`400 validation_error`), shown under that field. */
export interface ReadingSheetErrors {
  /** The error of the day. */
  date?: string;
  /** The error of the note. */
  note?: string;
  /** The error of the value. */
  value?: string;
}

/** Save runs while the reading is written, or is blocked with a reason. */
export type ReadingSheetSaveProps =
  | {
      /** Blocks Save while it stays focusable, such as offline; pair it with its reason. */
      saveDisabled?: false;
      /** Why the value cannot be saved now, such as "You are offline. Connect to save it". */
      saveDisabledReason?: never;
      /** Shows a spinner on Save and blocks it while the reading is written. */
      saving?: false;
      /** What is running, such as "Saving the value". */
      savingReason?: never;
    }
  | {
      saveDisabled: true;
      /** Why the value cannot be saved now, such as "You are offline. Connect to save it". */
      saveDisabledReason: string;
      saving?: false;
      savingReason?: never;
    }
  | {
      saveDisabled?: false;
      saveDisabledReason?: never;
      /** Shows a spinner on Save and blocks it while the reading is written. */
      saving: true;
      /** What is running, such as "Saving the value". */
      savingReason: string;
    };

export type ReadingSheetProps = ReadingSheetSaveProps & {
  /**
   * A Banner over the fields, such as the error of `goal_not_open` (the goal closed) or
   * `metric_not_outcome`.
   */
  banner?: ReactNode;
  /** Names the action that closes without saving, such as "Cancel". */
  cancelLabel: string;
  /** The accessible name of the close button, such as "Close". */
  closeLabel: string;
  /** The day the sheet controls when the product owns it, as `YYYY-MM-DD`. */
  date?: string;
  /** The texts and calendar of the date field. */
  dateField: ReadingSheetDateField;
  /** The goal's deadline, as `YYYY-MM-DD`: the latest day, unless today comes first. */
  deadline: string;
  /** The day the sheet starts on when it owns it; the latest day allowed by default. */
  defaultDate?: string;
  /** The note the sheet starts with when it owns it, such as when editing a day's value. */
  defaultNote?: string;
  /** The value the sheet starts with when it owns it, such as the current value. */
  defaultValue?: number;
  /** One sentence under the title, such as the metric's minimum and target. */
  description?: string;
  /** Errors the server returned on a field, shown under it. */
  errors?: ReadingSheetErrors;
  /** The goal's first counted day (`first_day`), as `YYYY-MM-DD`: the earliest day allowed. */
  firstDay: string;
  /** Renders the sheet in place for documentation previews only; see BottomSheet. */
  inline?: BottomSheetInline;
  /** The BCP 47 locale of the value, the calendar and the dates, such as `es-CO`. */
  locale: string;
  /** The note the sheet controls when the product owns it. */
  note?: string;
  /** The texts of the note field. */
  noteField: ReadingSheetNoteField;
  /** Runs on Cancel, the X, Escape or a swipe; nothing is saved. */
  onClose: () => void;
  /** Runs with the new day when the person changes it. */
  onDateChange?: (date: string) => void;
  /** Runs with the new note when the person changes it. */
  onNoteChange?: (note: string) => void;
  /**
   * Runs on Save, or on Enter in a field, once every field is valid, with the reading to send.
   * The product writes it and closes the sheet.
   */
  onSave: (reading: ReadingSheetReading) => void;
  /** Runs with the number typed, or `null` while the value is empty or not a number. */
  onValueChange?: (value: number | null) => void;
  /** Whether the sheet is shown; the product owns this state. */
  open: boolean;
  /** Names the action that writes the reading, such as "Save". */
  saveLabel: string;
  /** What the sheet records, such as "Add a value to Weight". */
  title: string;
  /** Today as `YYYY-MM-DD` in the person's time zone: no reading is dated after it. */
  today: string;
  /** The value the sheet controls when the product owns it; `null` for empty. */
  value?: number | null;
  /** The texts of the value field. */
  valueField: ReadingSheetValueField;
};

/**
 * The sheet that records one value of an outcome metric: the value in the metric's unit, the day,
 * from the goal's first counted day to its deadline and never after today, and an optional note.
 * One value per metric and day, so a value on a day that has one replaces it. Save checks the three
 * fields and hands the reading to the product, which writes it.
 */
export function ReadingSheet({
  banner,
  cancelLabel,
  closeLabel,
  date,
  dateField,
  deadline,
  defaultDate,
  defaultNote = '',
  defaultValue,
  description,
  errors,
  firstDay,
  inline,
  locale,
  note,
  noteField,
  onClose,
  onDateChange,
  onNoteChange,
  onSave,
  onValueChange,
  open,
  saveDisabled,
  saveDisabledReason,
  saveLabel,
  saving,
  savingReason,
  title,
  today,
  value,
  valueField,
}: ReadingSheetProps) {
  const formId = useId();
  // Dates as `YYYY-MM-DD` sort as text, so the earlier of the deadline and today is the latest day.
  const lastDay = deadline < today ? deadline : today;
  const startDate = defaultDate ?? lastDay;

  const [ownValue, setOwnValue] = useState<number | null>(defaultValue ?? null);
  const [ownDate, setOwnDate] = useState(startDate);
  const [ownNote, setOwnNote] = useState(defaultNote);
  // Each time the sheet opens, a sheet that owns its fields starts again from its defaults.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setOwnValue(defaultValue ?? null);
      setOwnDate(startDate);
      setOwnNote(defaultNote);
    }
  }

  const currentValue = value !== undefined ? value : ownValue;
  const currentDate = date ?? ownDate;
  const currentNote = note ?? ownNote;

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
    if (currentValue === null) return;
    onSave({ localDate: currentDate, note: currentNote.trim(), value: currentValue });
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
        <NumberWithUnit
          label={valueField.label}
          helper={valueField.helper}
          placeholder={valueField.placeholder}
          errorMessages={valueField.errorMessages}
          error={errors?.value}
          unit={valueField.unit}
          locale={locale}
          min={0}
          max={valueField.max}
          required
          value={currentValue}
          onValueChange={(next) => {
            if (value === undefined) setOwnValue(next);
            onValueChange?.(next);
          }}
        />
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
          value={currentDate}
          onChange={(event) => {
            const next = event.currentTarget.value;
            if (date === undefined) setOwnDate(next);
            onDateChange?.(next);
          }}
        />
        <FormField
          type="multiline"
          label={noteField.label}
          helper={noteField.helper}
          placeholder={noteField.placeholder}
          counterLabel={noteField.counterLabel}
          maxLength={READING_NOTE_MAX_LENGTH}
          errorMessages={{}}
          error={errors?.note}
          rows={2}
          value={currentNote}
          onChange={(event) => {
            const next = event.currentTarget.value;
            if (note === undefined) setOwnNote(next);
            onNoteChange?.(next);
          }}
        />
      </form>
    </BottomSheet>
  );
}
