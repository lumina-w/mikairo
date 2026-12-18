import {
  type ChangeEvent,
  type FocusEvent,
  type FormEvent,
  type ReactNode,
  useId,
  useState,
} from 'react';
import {
  Input,
  type InputDisabledProps,
  type InputReadOnlyProps,
  type InputSize,
} from '@/components/atoms/input/input';
import { Label } from '@/components/atoms/label/label';
import { Text } from '@/components/atoms/text/text';
import { Textarea } from '@/components/atoms/textarea/textarea';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { FieldMessage } from '@/components/molecules/field-message/field-message';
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

/** Free text is limited by length, so it carries a counter; the other types have a fixed shape. */
export type FormFieldTypeProps =
  | {
      /** Accessible text for the counter, such as "15 of 40 characters", from the product. */
      counterLabel: (length: number, maxLength: number) => string;
      max?: never;
      /** The most characters it takes; the counter shows the length against it. */
      maxLength: number;
      min?: never;
      /** Names the toggle that shows the password, such as "Show password". */
      revealLabel?: never;
      /** The visible lines of a `multiline` field before it scrolls. */
      rows?: number;
      step?: never;
      /** The kind of value; it picks the control, the keyboard and what the browser validates. */
      type?: 'email' | 'multiline' | 'text';
    }
  | {
      /** Accessible text for the counter, such as "15 of 40 characters", from the product. */
      counterLabel: (length: number, maxLength: number) => string;
      max?: never;
      /** The most characters it takes; the counter shows the length against it. */
      maxLength: number;
      min?: never;
      /** Names the toggle that shows the password, such as "Show password". */
      revealLabel: string;
      rows?: never;
      step?: never;
      /** The kind of value; it picks the control, the keyboard and what the browser validates. */
      type: 'password';
    }
  | {
      counterLabel?: never;
      /** The highest value: a number, or a date or time in ISO form. */
      max?: number | string;
      maxLength?: never;
      /** The lowest value: a number, or a date or time in ISO form. */
      min?: number | string;
      revealLabel?: never;
      rows?: never;
      /** The step between values; whole numbers by default. */
      step?: number | string;
      /** The kind of value; it picks the control, the keyboard and what the browser validates. */
      type: 'date' | 'number' | 'time';
    };

export type FormFieldProps = FormFieldTypeProps &
  InputDisabledProps &
  InputReadOnlyProps & {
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
    /** What the person needs before typing, in one sentence; always shown until an error. */
    helper: string;
    /** The control's id; generated when left out. */
    id?: string;
    /** The visible label, passed by the product in its language. */
    label: string;
    /** The field's name in the form data. */
    name?: string;
    /** Runs when the field loses focus, after it checks its value. */
    onBlur?: (event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
    /** Runs on every change of the value, after the counter and the check update. */
    onChange?: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
    /** An example of the expected value, never a replacement for the label. */
    placeholder: string;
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
  className,
  counterLabel,
  defaultValue,
  disabled = false,
  disabledReason,
  error,
  errorMessages,
  helper,
  id,
  label,
  maxLength,
  onBlur,
  onChange,
  readOnly = false,
  readOnlyReason,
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

  const check = (element: Control) => {
    setReason(failure(element));
    setBrowserText(element.validationMessage);
  };
  const invalidText = reason ? (errorMessages[reason] ?? browserText) : '';
  const message = error ?? (touched && invalidText ? invalidText : undefined);
  const counted = maxLength !== undefined && counterLabel !== undefined;
  const describedBy = [messageId, counted && counterId].filter(Boolean).join(' ');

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

  let field: ReactNode;
  if (type === 'multiline') {
    field = <Textarea {...props} {...shared} {...disabledProps} {...readOnlyProps} rows={rows} />;
  } else if (type === 'password') {
    field = (
      <Input
        {...props}
        {...shared}
        {...disabledProps}
        {...readOnlyProps}
        revealLabel={revealLabel}
        size={size}
        type="password"
      />
    );
  } else {
    field = (
      <Input {...props} {...shared} {...disabledProps} {...readOnlyProps} size={size} type={type} />
    );
  }

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <Label htmlFor={controlId} disabled={disabled} required={required}>
        {label}
      </Label>
      {field}
      <div className="flex items-start gap-2">
        <FieldMessage
          key={message ? 'error' : 'helper'}
          id={messageId}
          tone={message ? 'error' : 'helper'}
        >
          {message ?? helper}
        </FieldMessage>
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
    </div>
  );
}
