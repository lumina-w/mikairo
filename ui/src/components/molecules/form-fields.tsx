import { Search } from 'lucide-react';
import {
  forwardRef,
  useId,
  type FieldsetHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { cn } from '../../lib/cn';
import { FieldMessage, Label } from '../atoms/labels';
import {
  Checkbox,
  Radio,
  Select,
  TextInput,
  TimeInput,
  type CheckboxProps,
  type SelectProps,
  type TextInputProps,
} from '../atoms/form-controls';
import { Icon } from '../atoms/icon';

export interface TextFieldProps extends Omit<TextInputProps, 'id' | 'invalid'> {
  label: ReactNode;
  helper?: ReactNode;
  error?: ReactNode;
  fieldClassName?: string;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, helper, error, className, fieldClassName, ...props },
  ref,
) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? helper;
  return (
    <div className={cn('mk-form-field', fieldClassName)}>
      <Label htmlFor={id}>{label}</Label>
      <TextInput
        {...props}
        ref={ref}
        id={id}
        invalid={Boolean(error)}
        aria-describedby={message ? messageId : undefined}
        className={className}
      />
      {message ? (
        <FieldMessage id={messageId} tone={error ? 'error' : 'helper'}>
          {message}
        </FieldMessage>
      ) : null}
    </div>
  );
});

export interface SelectFieldProps extends Omit<SelectProps, 'id' | 'invalid'> {
  label: ReactNode;
  helper?: ReactNode;
  error?: ReactNode;
  fieldClassName?: string;
}

export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(function SelectField(
  { label, helper, error, className, fieldClassName, children, ...props },
  ref,
) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? helper;
  return (
    <div className={cn('mk-form-field', fieldClassName)}>
      <Label htmlFor={id}>{label}</Label>
      <Select
        {...props}
        ref={ref}
        id={id}
        invalid={Boolean(error)}
        aria-describedby={message ? messageId : undefined}
        className={className}
      >
        {children}
      </Select>
      {message ? (
        <FieldMessage id={messageId} tone={error ? 'error' : 'helper'}>
          {message}
        </FieldMessage>
      ) : null}
    </div>
  );
});

export interface SearchFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  fieldClassName?: string;
}

export const SearchField = forwardRef<HTMLInputElement, SearchFieldProps>(function SearchField(
  { label, className, fieldClassName, ...props },
  ref,
) {
  const id = useId();
  return (
    <label className={cn('mk-search-field', fieldClassName)} htmlFor={id}>
      <span className="mk-visually-hidden">{label}</span>
      <TextInput
        {...props}
        ref={ref}
        id={id}
        type="search"
        leadingAdornment={<Icon icon={Search} size="sm" />}
        className={cn('mk-search-field__input', className)}
      />
    </label>
  );
});

export interface TimeFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'id'> {
  label: ReactNode;
  helper?: ReactNode;
  error?: ReactNode;
  fieldClassName?: string;
}

export const TimeField = forwardRef<HTMLInputElement, TimeFieldProps>(function TimeField(
  { label, helper, error, className, fieldClassName, ...props },
  ref,
) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? helper;
  return (
    <div className={cn('mk-form-field', fieldClassName)}>
      <Label htmlFor={id}>{label}</Label>
      <TimeInput
        {...props}
        ref={ref}
        id={id}
        invalid={Boolean(error)}
        aria-describedby={message ? messageId : undefined}
        className={className}
      />
      {message ? (
        <FieldMessage id={messageId} tone={error ? 'error' : 'helper'}>
          {message}
        </FieldMessage>
      ) : null}
    </div>
  );
});

export interface CheckboxFieldProps extends Omit<CheckboxProps, 'label'> {
  label: ReactNode;
  helper?: ReactNode;
  error?: ReactNode;
}

export function CheckboxField({ label, helper, error, ...props }: CheckboxFieldProps) {
  const messageId = useId();
  const message = error ?? helper;
  return (
    <div className="mk-checkbox-field">
      <Checkbox
        {...props}
        aria-describedby={message ? messageId : undefined}
        invalid={Boolean(error)}
        label={label}
      />
      {message ? (
        <FieldMessage id={messageId} tone={error ? 'error' : 'helper'}>
          {message}
        </FieldMessage>
      ) : null}
    </div>
  );
}

export interface RadioGroupProps extends FieldsetHTMLAttributes<HTMLFieldSetElement> {
  label: ReactNode;
  children: ReactNode;
}

export function RadioGroup({ label, children, className, ...props }: RadioGroupProps) {
  return (
    <fieldset className={cn('mk-radio-group', className)} {...props}>
      <legend className="mk-radio-group__label">{label}</legend>
      <div className="mk-radio-group__options">{children}</div>
    </fieldset>
  );
}

export interface RadioFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
}

export function RadioField({ label, ...props }: RadioFieldProps) {
  return <Radio {...props} label={label} />;
}
