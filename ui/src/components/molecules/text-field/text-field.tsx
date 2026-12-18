import type { ComponentProps, ReactNode } from 'react';
import {
  Input,
  type InputDisabledProps,
  type InputReadOnlyProps,
  type InputSize,
} from '@/components/atoms/input/input';
import { FormField, type FormFieldProps } from '@/components/molecules/form-field/form-field';

export type TextFieldType = 'email' | 'text';

export type TextFieldProps = Omit<FormFieldProps, 'children' | 'disabled'> &
  Omit<
    ComponentProps<'input'>,
    | 'aria-describedby'
    | 'aria-invalid'
    | 'children'
    | 'className'
    | 'disabled'
    | 'id'
    | 'readOnly'
    | 'size'
    | 'type'
  > &
  InputDisabledProps &
  InputReadOnlyProps & {
    /** The input height: `control-md` (44 px) or `control-lg` (48 px). */
    size?: InputSize;
    /** Content after the text, such as a unit. */
    trailing?: ReactNode;
    /** Text, or email with the email keyboard and autofill. */
    type?: TextFieldType;
  };

/**
 * A FormField holding a text or email Input: the label names the input, and the helper, the
 * error and the counter describe it. Every other prop goes to the input.
 */
export function TextField({
  className,
  counter,
  disabled = false,
  disabledReason,
  error,
  helper,
  id,
  label,
  optionalText,
  readOnly = false,
  readOnlyReason,
  size = 'md',
  trailing,
  type = 'text',
  ...props
}: TextFieldProps) {
  const disabledProps: InputDisabledProps = disabled
    ? { disabled: true, disabledReason: disabledReason as string }
    : {};
  const readOnlyProps: InputReadOnlyProps = readOnly
    ? { readOnly: true, readOnlyReason: readOnlyReason as string }
    : {};
  return (
    <FormField
      className={className}
      counter={counter}
      disabled={disabled}
      error={error}
      helper={helper}
      id={id}
      label={label}
      optionalText={optionalText}
    >
      {(control) => (
        <Input
          {...props}
          {...control}
          {...disabledProps}
          {...readOnlyProps}
          size={size}
          trailing={trailing}
          type={type}
        />
      )}
    </FormField>
  );
}
