import { Calendar as CalendarIcon, Clock } from 'lucide-react';
import {
  type ChangeEvent,
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  useId,
  useRef,
  useState,
} from 'react';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import {
  Input,
  type InputDisabledProps,
  type InputReadOnlyProps,
  type InputSize,
} from '@/components/atoms/input/input';
import { Label } from '@/components/atoms/label/label';
import { Popover } from '@/components/atoms/popover/popover';
import { Text } from '@/components/atoms/text/text';
import { Textarea } from '@/components/atoms/textarea/textarea';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import {
  Calendar,
  type CalendarLabels,
  type CalendarRange,
} from '@/components/molecules/calendar/calendar';
import { FieldMessage } from '@/components/molecules/field-message/field-message';
import {
  TimeList,
  type TimeListLabels,
  type TimeListRange,
} from '@/components/molecules/time-list/time-list';
import { cn } from '@/lib/cn';

/** The kind of value; it picks the control, the keyboard and what the browser validates. */
export type FormFieldType =
  'date' | 'email' | 'multiline' | 'number' | 'password' | 'text' | 'time';

/** Why a value fails, as the browser's constraint validation names it, in the order it is shown. */
export type FormFieldValidity =
  | 'valueMissing'
  | 'badInput'
  | 'typeMismatch'
  | 'patternMismatch'
  | 'tooShort'
  | 'tooLong'
  | 'rangeUnderflow'
  | 'rangeOverflow'
  | 'stepMismatch';

const validityOrder: FormFieldValidity[] = [
  'valueMissing',
  'badInput',
  'typeMismatch',
  'patternMismatch',
  'tooShort',
  'tooLong',
  'rangeUnderflow',
  'rangeOverflow',
  'stepMismatch',
];

/** The product's calendar that a `date` field opens in place of the browser's. */
export interface FormFieldCalendar {
  /**
   * Shows the panel when the field mounts, such as on a step whose only task is picking it. The
   * focus stays where it is; it moves into the panel only when the person opens it.
   */
  defaultOpen?: boolean;
  /**
   * The Calendar's texts and `open`, which names the button and the panel, such as "Choose a date".
   */
  labels: CalendarLabels & { open: string };
  /** The language of the month and weekday names, such as `es` or `en`. */
  locale?: string;
  /** Today as `YYYY-MM-DD` in the person's time zone; the device's date by default. */
  today?: string;
  /** The first day of the week, as the product's `week_start_day`: 0 is Monday. */
  weekStartDay?: number;
}

/** The product's time columns that a `time` field opens in place of the browser's picker. */
export interface FormFieldClock {
  /**
   * Shows the panel when the field mounts, such as on a step whose only task is picking it. The
   * focus stays where it is; it moves into the panel only when the person opens it.
   */
  defaultOpen?: boolean;
  /** A 12-hour clock with a.m. and p.m., or a 24-hour one; the `locale`'s by default. */
  hourCycle?: 12 | 24;
  /**
   * The TimeList's texts and `open`, which names the button and the panel, such as "Choose a time".
   */
  labels: TimeListLabels & { open: string };
  /** The language of the a.m. and p.m. names and of the default clock, such as `es` or `en`. */
  locale?: string;
  /** The minutes between the options of the picker; 5 by default. Typing takes any minute. */
  minuteStep?: number;
}

/**
 * Text and multiline are limited by length, so they carry a counter; email and password take one
 * only when asked, since the length of an address or a password tells the person nothing. The
 * other types have a fixed shape.
 */
export type FormFieldTypeProps =
  | {
      calendar?: never;
      clock?: never;
      /**
       * Free text: the accessible text of the counter, such as "15 of 40 characters", from the
       * product. Required for `text` and `multiline`; optional for `email` and `password`, which
       * show the counter only when both `counterLabel` and `maxLength` are passed.
       */
      counterLabel: (length: number, maxLength: number) => string;
      max?: never;
      /**
       * Free text: the most characters it takes; the counter shows the length against it. Required
       * for `text` and `multiline`; optional for `email` and `password`, where it limits the input
       * alone and shows no counter without `counterLabel`.
       */
      maxLength: number;
      min?: never;
      outOfRangeReason?: never;
      /**
       * `password` only, required there: names the toggle that shows the password, such as
       * "Show password".
       */
      revealLabel?: never;
      /** `multiline` only: the visible lines before the text scrolls; 3 by default. */
      rows?: number;
      step?: never;
      /**
       * The kind of value; it picks the control (Input, or Textarea for `multiline`), the keyboard
       * and what the browser validates.
       */
      type?: 'multiline' | 'text';
    }
  | {
      calendar?: never;
      clock?: never;
      /**
       * Free text: the accessible text of the counter, such as "15 of 40 characters", from the
       * product. Required for `text` and `multiline`; optional for `email` and `password`, which
       * show the counter only when both `counterLabel` and `maxLength` are passed.
       */
      counterLabel?: (length: number, maxLength: number) => string;
      max?: never;
      /**
       * Free text: the most characters it takes; the counter shows the length against it. Required
       * for `text` and `multiline`; optional for `email` and `password`, where it limits the input
       * alone and shows no counter without `counterLabel`.
       */
      maxLength?: number;
      min?: never;
      outOfRangeReason?: never;
      revealLabel?: never;
      rows?: never;
      step?: never;
      /**
       * The kind of value; it picks the control (Input, or Textarea for `multiline`), the keyboard
       * and what the browser validates.
       */
      type: 'email';
    }
  | {
      calendar?: never;
      clock?: never;
      /**
       * Free text: the accessible text of the counter, such as "15 of 40 characters", from the
       * product. Required for `text` and `multiline`; optional for `email` and `password`, which
       * show the counter only when both `counterLabel` and `maxLength` are passed.
       */
      counterLabel?: (length: number, maxLength: number) => string;
      max?: never;
      /**
       * Free text: the most characters it takes; the counter shows the length against it. Required
       * for `text` and `multiline`; optional for `email` and `password`, where it limits the input
       * alone and shows no counter without `counterLabel`.
       */
      maxLength?: number;
      min?: never;
      outOfRangeReason?: never;
      /**
       * `password` only, required there: names the toggle that shows the password, such as
       * "Show password".
       */
      revealLabel: string;
      rows?: never;
      step?: never;
      /**
       * The kind of value; it picks the control (Input, or Textarea for `multiline`), the keyboard
       * and what the browser validates.
       */
      type: 'password';
    }
  | ({
      /**
       * `date` only, required there: the Calendar's labels, language, today and week start; the
       * button at the end of the field opens it.
       */
      calendar: FormFieldCalendar;
      clock?: never;
      counterLabel?: never;
      maxLength?: never;
      revealLabel?: never;
      rows?: never;
      step?: never;
      /**
       * The kind of value; it picks the control (Input, or Textarea for `multiline`), the keyboard
       * and what the browser validates.
       */
      type: 'date';
    } & CalendarRange)
  | {
      calendar?: never;
      clock?: never;
      counterLabel?: never;
      /**
       * `date`: the latest date, as `YYYY-MM-DD`. `number`: the highest value. `time`: the latest
       * time, as `HH:MM`.
       */
      max?: number;
      maxLength?: never;
      /**
       * `date`: the earliest date, as `YYYY-MM-DD`. `number`: the lowest value. `time`: the
       * earliest time, as `HH:MM`.
       */
      min?: number;
      outOfRangeReason?: never;
      revealLabel?: never;
      rows?: never;
      /**
       * `number`: the step between values, 1 (whole numbers) by default. `time`: the seconds
       * between valid values, as the browser's `step`; any minute by default.
       */
      step?: number;
      /**
       * The kind of value; it picks the control (Input, or Textarea for `multiline`), the keyboard
       * and what the browser validates.
       */
      type: 'number';
    }
  | ({
      calendar?: never;
      /**
       * `time` only, required there: the TimeList's labels, language, clock and minute step; the
       * button at the end of the field opens it.
       */
      clock: FormFieldClock;
      counterLabel?: never;
      maxLength?: never;
      revealLabel?: never;
      rows?: never;
      /**
       * `number`: the step between values, 1 (whole numbers) by default. `time`: the seconds
       * between valid values, as the browser's `step`; any minute by default.
       */
      step?: number;
      /**
       * The kind of value; it picks the control (Input, or Textarea for `multiline`), the keyboard
       * and what the browser validates.
       */
      type: 'time';
    } & TimeListRange);

export type FormFieldProps = FormFieldTypeProps &
  InputDisabledProps &
  InputReadOnlyProps & {
    /**
     * A Button beside the control that uses its value, such as "Add reminder". It keeps its own
     * width and the control takes the rest; in a narrow column it goes under the control.
     */
    action?: ReactNode;
    /** The browser's autofill hint, such as `email`, `name` or `new-password`. */
    autoComplete?: string;
    /** Extra classes for the wrapper, such as its width in a grid. */
    className?: string;
    /** The starting value when the field manages its own value. */
    defaultValue?: string;
    /** An error from outside the field, such as the server's; it wins over the validation. */
    error?: string;
    /**
     * The message for each way the value can fail, translated by the product. A reason left out
     * falls back to the browser's own message.
     */
    errorMessages: Partial<Record<FormFieldValidity, string>>;
    /**
     * What the person needs before typing, in one sentence; shown until an error. Leave it out
     * only when the label says it all, such as the email and password of a sign-in form: the
     * message line then collapses and an error still takes its place.
     */
    helper?: string;
    /** The control's id; generated when left out. */
    id?: string;
    /** The visible label, passed by the product in its language. */
    label: string;
    /**
     * The field's name in the form data. Optional: react-hook-form's `register` passes it, and a
     * controlled field (`value` and `onChange`) does not need one.
     */
    name?: string;
    /** Runs when the field loses focus, after it checks its value. */
    onBlur?: (event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
    /** Runs on every change of the value, after the counter and the check update. */
    onChange?: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
    /**
     * The word that marks an optional field, such as "(optional)", in the product's language: muted
     * after the text and read with it. Left out of a `required` field.
     */
    optionalLabel?: string;
    /**
     * An example of the expected value, never a replacement for the label. Date and time fields
     * show the browser's own format instead while they are empty.
     */
    placeholder: string;
    /** The control element, such as the one react-hook-form's `register` reads and focuses. */
    ref?: Ref<HTMLInputElement | HTMLTextAreaElement>;
    /** Marks the field with a red asterisk and makes an empty value fail. */
    required?: boolean;
    /** The control height of single-line types: `control-md` (44 px) or `control-lg` (48 px). */
    size?: InputSize;
    /** The value when the product owns it; pair it with `onChange`. */
    value?: string;
  };

type Control = HTMLInputElement | HTMLTextAreaElement;

function failure(element: Control): FormFieldValidity | undefined {
  return validityOrder.find((reason) => element.validity[reason]);
}

/**
 * A label, one Input or Textarea, its FieldMessage and, for free text, a counter. The value is
 * checked with the browser's constraint validation when the person leaves the field or submits
 * the form, never while they type the first time; after that it is checked on every change.
 */
export function FormField({
  action,
  calendar,
  className,
  clock,
  counterLabel,
  defaultValue,
  disabled = false,
  disabledReason,
  error,
  errorMessages,
  helper,
  id,
  label,
  max,
  maxLength,
  min,
  onBlur,
  onChange,
  optionalLabel,
  outOfRangeReason,
  readOnly = false,
  readOnlyReason,
  ref,
  required = false,
  revealLabel,
  rows,
  size = 'md',
  type = 'text',
  value,
  ...props
}: FormFieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const messageId = `${controlId}-message`;
  const counterId = `${controlId}-counter`;
  const [touched, setTouched] = useState(false);
  const [reason, setReason] = useState<FormFieldValidity>();
  const [browserText, setBrowserText] = useState('');
  const [ownLength, setOwnLength] = useState(defaultValue?.length ?? 0);
  const length = value === undefined ? ownLength : value.length;
  const inputRef = useRef<HTMLInputElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  // The picker writes through its own handle on the input and still gives the caller theirs.
  const setInputRef = (element: HTMLInputElement | null) => {
    inputRef.current = element;
    if (typeof ref === 'function') ref(element);
    else if (ref) (ref as { current: HTMLInputElement | null }).current = element;
  };
  const pickerLabel = type === 'date' ? calendar?.labels.open : clock?.labels.open;
  const picker = pickerLabel !== undefined && !disabled && !readOnly;
  const openOnMount =
    picker && Boolean(type === 'date' ? calendar?.defaultOpen : clock?.defaultOpen);
  const [pickerOpen, setPickerOpen] = useState(openOnMount);
  // Opened by the person, the panel takes the focus; opened on mount, it leaves the focus alone.
  const [pickerFocus, setPickerFocus] = useState(!openOnMount);
  const [pickerValue, setPickerValue] = useState(openOnMount ? (value ?? defaultValue ?? '') : '');

  const check = (element: Control) => {
    setReason(failure(element));
    setBrowserText(element.validationMessage);
  };
  const invalidText = reason ? (errorMessages[reason] ?? browserText) : '';
  const message = error ?? (touched && invalidText ? invalidText : undefined);
  const counted = maxLength !== undefined && counterLabel !== undefined;
  const shownMessage = message || helper || undefined;
  const describedBy =
    [shownMessage !== undefined && messageId, counted && counterId].filter(Boolean).join(' ') ||
    undefined;

  const disabledProps: InputDisabledProps = disabled
    ? { disabled: true, disabledReason: disabledReason as string }
    : {};
  const readOnlyProps: InputReadOnlyProps = readOnly
    ? { readOnly: true, readOnlyReason: readOnlyReason as string }
    : {};
  const shared = {
    'aria-describedby': describedBy,
    'aria-required': required || undefined,
    id: controlId,
    invalid: Boolean(message),
    maxLength,
    required,
    defaultValue,
    value,
    onBlur: (event: FocusEvent<Control>) => {
      setTouched(true);
      check(event.currentTarget);
      onBlur?.(event);
    },
    onChange: (event: ChangeEvent<Control>) => {
      setOwnLength(event.currentTarget.value.length);
      if (touched) check(event.currentTarget);
      onChange?.(event);
    },
    // Submitting the form fires `invalid`; the field shows its own message, not the browser's bubble.
    onInvalid: (event: FormEvent<Control>) => {
      event.preventDefault();
      setTouched(true);
      check(event.currentTarget);
    },
  };

  const openPicker = (open: boolean) => {
    if (open) {
      setPickerValue(inputRef.current?.value ?? '');
      setPickerFocus(true);
    }
    setPickerOpen(open);
  };
  // A picked value is written the way typing writes it, so the form, `onChange` and the check see it.
  const pick = (picked: string, close = true) => {
    const input = inputRef.current;
    setPickerValue(picked);
    if (close) setPickerOpen(false);
    if (!input) return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, picked);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    setTouched(true);
    check(input);
  };

  let field: ReactNode;
  if (type === 'multiline') {
    field = (
      <Textarea
        {...props}
        {...shared}
        {...disabledProps}
        {...readOnlyProps}
        ref={ref as Ref<HTMLTextAreaElement>}
        rows={rows}
      />
    );
  } else if (type === 'password') {
    field = (
      <Input
        {...props}
        {...shared}
        {...disabledProps}
        {...readOnlyProps}
        ref={ref as Ref<HTMLInputElement>}
        revealLabel={revealLabel}
        size={size}
        type="password"
      />
    );
  } else if (picker && (type === 'date' || type === 'time')) {
    const range = {
      max: typeof max === 'string' ? max : undefined,
      min: typeof min === 'string' ? min : undefined,
    };
    // The types give a reason whenever a time range is set.
    const timeRange: TimeListRange = outOfRangeReason ? { ...range, outOfRangeReason } : {};
    const dateRange: CalendarRange = outOfRangeReason ? { ...range, outOfRangeReason } : {};
    field = (
      <div ref={anchorRef} className="flex w-full">
        <Input
          {...props}
          {...shared}
          {...disabledProps}
          {...readOnlyProps}
          ref={setInputRef}
          min={min}
          max={max}
          size={size}
          type={type}
          data-own-picker=""
          // Alt + Down opens the browser's picker on a date or time input; here it opens the product's.
          onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
            if (event.altKey && event.key === 'ArrowDown') {
              event.preventDefault();
              openPicker(true);
            }
          }}
          trailing={
            <Popover
              anchorRef={anchorRef}
              matchAnchorWidth
              label={pickerLabel}
              open={pickerOpen}
              onOpenChange={openPicker}
              onOpenAutoFocus={(event) => event.preventDefault()}
              trigger={
                <IconButton
                  variant="field"
                  icon={type === 'date' ? CalendarIcon : Clock}
                  aria-label={pickerLabel}
                />
              }
            >
              {calendar && (
                <Calendar
                  {...dateRange}
                  initialFocus={pickerFocus}
                  labels={calendar.labels}
                  locale={calendar.locale}
                  today={calendar.today}
                  value={pickerValue}
                  weekStartDay={calendar.weekStartDay}
                  onSelect={(day) => pick(day)}
                />
              )}
              {clock && (
                // The hour and the period keep the panel open; the minute completes the time.
                <TimeList
                  {...timeRange}
                  initialFocus={pickerFocus}
                  hourCycle={clock.hourCycle}
                  labels={clock.labels}
                  locale={clock.locale}
                  minuteStep={clock.minuteStep}
                  value={pickerValue}
                  onSelect={(time, column) => pick(time, column === 'minute')}
                />
              )}
            </Popover>
          }
        />
      </div>
    );
  } else {
    field = (
      <Input
        {...props}
        {...shared}
        {...disabledProps}
        {...readOnlyProps}
        ref={ref as Ref<HTMLInputElement>}
        min={min}
        max={max}
        size={size}
        type={type}
        // Disabled or read only, there is nothing to pick, so the browser's button hides too.
        data-own-picker={pickerLabel === undefined ? undefined : ''}
      />
    );
  }

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <Label
        htmlFor={controlId}
        disabled={disabled}
        required={required}
        optionalLabel={optionalLabel}
      >
        {label}
      </Label>
      {action ? (
        <div data-part="control-row" className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-[1_1_calc(var(--mk-size-field-narrow)/2)]">{field}</div>
          {action}
        </div>
      ) : (
        field
      )}
      {(shownMessage !== undefined || counted) && (
        <div className="flex items-start gap-2">
          {shownMessage !== undefined && (
            <FieldMessage
              key={message ? 'error' : 'helper'}
              id={messageId}
              tone={message ? 'error' : 'helper'}
            >
              {shownMessage}
            </FieldMessage>
          )}
          {counted && (
            <Text
              as="span"
              id={counterId}
              variant="caption"
              tone="muted"
              className="ms-auto shrink-0 tabular-nums"
            >
              <span aria-hidden="true">
                {length}/{maxLength}
              </span>
              <VisuallyHidden>{counterLabel(length, maxLength)}</VisuallyHidden>
            </Text>
          )}
        </div>
      )}
    </div>
  );
}
