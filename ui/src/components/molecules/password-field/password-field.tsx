import type { ComponentProps } from 'react';
import {
  Input,
  type InputDisabledProps,
  type InputReadOnlyProps,
  type InputSize,
} from '@/components/atoms/input/input';
import { FormField, type FormFieldProps } from '@/components/molecules/form-field/form-field';

export type PasswordFieldProps = Omit<FormFieldProps, 'children' | 'counter' | 'disabled'> &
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
    /**
     * Names the toggle that shows the password, such as "Show password". The toggle keeps this
     * one name and says whether the password shows with `aria-pressed`.
     */
    revealLabel: string;
    /** The input height: `control-md` (44 px) or `control-lg` (48 px). */
    size?: InputSize;
  };

/**
 * A FormField holding a password Input with its show and hide toggle. The toggle is the input's
 * own `field` icon button, so it sits inside the field and never covers the text.
 */
export function PasswordField({
  className,
  disabled = false,
  disabledReason,
  error,
  helper,
  id,
  label,
  optionalText,
  readOnly = false,
  readOnlyReason,
  revealLabel,
  size = 'md',
  ...props
}: PasswordFieldProps) {
  const disabledProps: InputDisabledProps = disabled
    ? { disabled: true, disabledReason: disabledReason as string }
    : {};
  const readOnlyProps: InputReadOnlyProps = readOnly
    ? { readOnly: true, readOnlyReason: readOnlyReason as string }
    : {};
  return (
    <FormField
      className={className}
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
          revealLabel={revealLabel}
          size={size}
          type="password"
        />
      )}
    </FormField>
  );
}
