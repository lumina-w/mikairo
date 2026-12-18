import { type ReactNode, useId } from 'react';
import { Label } from '@/components/atoms/label/label';
import { Text } from '@/components/atoms/text/text';
import { FieldMessage } from '@/components/molecules/field-message/field-message';
import { cn } from '@/lib/cn';

/** What FormField hands its control; Input and Checkbox take these props as they are. */
export interface FormFieldControlProps {
  'aria-describedby'?: string;
  id: string;
  invalid: boolean;
}

export interface FormFieldProps {
  /** Renders the control with the props that tie it to the label and the messages. */
  children: (control: FormFieldControlProps) => ReactNode;
  className?: string;
  /** A count such as "15/40", passed formatted by the product. */
  counter?: string;
  /** Softens the label; the control takes its own `disabled` and the reason for it. */
  disabled?: boolean;
  /** The error, which replaces the helper while it shows and marks the control invalid. */
  error?: string;
  /** A hint under the control. */
  helper?: string;
  /** The control's id; generated when left out. */
  id?: string;
  /** The visible label, passed by the product in its language. */
  label: string;
  /** Marks the field as optional with this text, such as "(optional)". */
  optionalText?: string;
}

/**
 * A label, one control and its messages. The control gets the id the label points at and
 * `aria-describedby` with the helper or the error and the counter, so a screen reader reads
 * them with the control; an error also marks it invalid.
 */
export function FormField({
  children,
  className,
  counter,
  disabled = false,
  error,
  helper,
  id,
  label,
  optionalText,
}: FormFieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const messageId = `${controlId}-message`;
  const counterId = `${controlId}-counter`;
  const message = error ?? helper;
  const describedBy =
    [message && messageId, counter && counterId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <Label htmlFor={controlId} disabled={disabled} optionalText={optionalText}>
        {label}
      </Label>
      {children({ 'aria-describedby': describedBy, id: controlId, invalid: Boolean(error) })}
      {(message || counter) && (
        <div className="flex items-start gap-2">
          {message && (
            <FieldMessage
              key={error ? 'error' : 'helper'}
              id={messageId}
              tone={error ? 'error' : 'helper'}
            >
              {message}
            </FieldMessage>
          )}
          {counter && (
            <Text
              as="span"
              id={counterId}
              variant="caption"
              tone="muted"
              className="ms-auto shrink-0 tabular-nums"
            >
              {counter}
            </Text>
          )}
        </div>
      )}
    </div>
  );
}
