import { type ComponentProps, type ReactNode, useId } from 'react';
import { Checkbox, type CheckboxDisabledProps } from '@/components/atoms/checkbox/checkbox';
import { Label } from '@/components/atoms/label/label';
import { FieldMessage } from '@/components/molecules/field-message/field-message';
import { cn } from '@/lib/cn';

export type CheckboxFieldProps = Omit<
  ComponentProps<'input'>,
  'aria-describedby' | 'aria-invalid' | 'children' | 'className' | 'disabled' | 'type'
> &
  CheckboxDisabledProps & {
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
  ...props
}: CheckboxFieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const messageId = `${controlId}-message`;
  const message = error ?? helper;
  const disabledProps: CheckboxDisabledProps = disabled
    ? { disabled: true, disabledReason: disabledReason as string }
    : {};
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <div className="flex items-start">
        <Checkbox
          {...props}
          {...disabledProps}
          id={controlId}
          aria-describedby={message ? messageId : undefined}
          invalid={Boolean(error)}
        />
        <span className="flex min-h-tap items-center">
          <Label htmlFor={controlId} disabled={disabled} className="block">
            {children}
          </Label>
        </span>
      </div>
      {message && (
        <FieldMessage
          key={error ? 'error' : 'helper'}
          id={messageId}
          tone={error ? 'error' : 'helper'}
          className="ps-tap"
        >
          {message}
        </FieldMessage>
      )}
    </div>
  );
}
