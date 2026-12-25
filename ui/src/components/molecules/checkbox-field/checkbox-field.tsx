import { type ComponentProps, type ReactNode, useId, useState } from 'react';
import { Checkbox, type CheckboxDisabledProps } from '@/components/atoms/checkbox/checkbox';
import { Label } from '@/components/atoms/label/label';
import { FieldMessage } from '@/components/molecules/field-message/field-message';
import { cn } from '@/lib/cn';

/** A required box says what to do when it is left empty, in place of the browser's bubble. */
export type CheckboxFieldRequiredProps =
  | {
      /** Marks the box required: the Label shows the asterisk and the form refuses an empty box. */
      required?: false;
      /** The error shown when the form is submitted with the box empty, such as "Accept to go on". */
      requiredMessage?: never;
    }
  | {
      /** Marks the box required: the Label shows the asterisk and the form refuses an empty box. */
      required: true;
      /** The error shown when the form is submitted with the box empty, such as "Accept to go on". */
      requiredMessage: string;
    };

export type CheckboxFieldProps = Omit<
  ComponentProps<'input'>,
  'aria-describedby' | 'aria-invalid' | 'children' | 'className' | 'disabled' | 'required' | 'type'
> &
  CheckboxDisabledProps &
  CheckboxFieldRequiredProps & {
    /** The label beside the box, passed in the product's language; it may hold a Link. */
    children: ReactNode;
    /** Extra classes for layout, such as width or margin; never to restyle the component. */
    className?: string;
    /** The error, which replaces the helper while it shows and marks the checkbox invalid. */
    error?: string;
    /** A hint under the label. */
    helper?: string;
  };

/**
 * A checkbox with its label beside it and a message under it, such as accepting the terms. The
 * label toggles the box, a link inside it opens without toggling, and the message describes the
 * checkbox. The box keeps its 44 px hit area and the label is centred on it.
 */
export function CheckboxField({
  children,
  className,
  disabled = false,
  disabledReason,
  error,
  helper,
  id,
  onChange,
  onInvalid,
  required = false,
  requiredMessage,
  ...props
}: CheckboxFieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const messageId = `${controlId}-message`;
  // Set when a submit finds the required box empty; checking the box clears it.
  const [missing, setMissing] = useState(false);
  const message = error ?? (missing ? requiredMessage : undefined) ?? helper;
  const showsError = Boolean(error ?? (missing ? requiredMessage : undefined));
  const disabledProps: CheckboxDisabledProps = disabled
    ? { disabled: true, disabledReason: disabledReason as string }
    : {};
  return (
    <div className={cn('flex items-start', className)}>
      <Checkbox
        {...props}
        {...disabledProps}
        id={controlId}
        required={required}
        aria-describedby={message ? messageId : undefined}
        invalid={showsError}
        onChange={(event) => {
          if (event.currentTarget.checked) setMissing(false);
          onChange?.(event);
        }}
        // Submitting with the box empty fires `invalid`: the field shows its own message, not the
        // browser's bubble.
        onInvalid={(event) => {
          event.preventDefault();
          setMissing(true);
          onInvalid?.(event);
        }}
      />
      {/* The padding centres the label's first line on the 44 px box, and the message follows the
          label text right under it. */}
      <div className="flex min-w-0 flex-col gap-1">
        <Label
          htmlFor={controlId}
          disabled={disabled}
          required={required}
          className="block pt-[calc((var(--mk-size-tap)-1lh)/2)]"
        >
          {children}
        </Label>
        {message && (
          <FieldMessage
            key={showsError ? 'error' : 'helper'}
            id={messageId}
            tone={showsError ? 'error' : 'helper'}
          >
            {message}
          </FieldMessage>
        )}
      </div>
    </div>
  );
}
