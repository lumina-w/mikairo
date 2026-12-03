import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/cn';

interface FieldControlProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export interface TextInputProps extends FieldControlProps {
  leadingAdornment?: ReactNode;
  trailingAdornment?: ReactNode;
  dense?: boolean;
  inputClassName?: string;
}

export type InputProps = TextInputProps;

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
  dense?: boolean;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className, invalid = false, dense = false, children, ...props },
  ref,
) {
  return (
    <span className={cn('mk-select-wrap', className)}>
      <select
        aria-invalid={invalid || undefined}
        className={cn('mk-select', dense && 'mk-select--dense', invalid && 'mk-select--invalid')}
        ref={ref}
        {...props}
      >
        {children}
      </select>
      <ChevronDown aria-hidden="true" className="mk-select__icon" />
    </span>
  );
});

export const TextInput = forwardRef<HTMLInputElement, TextInputProps>(function TextInput(
  {
    className,
    inputClassName,
    invalid = false,
    dense = false,
    leadingAdornment,
    trailingAdornment,
    ...props
  },
  ref,
) {
  return (
    <span className={cn('mk-input-wrap', className)}>
      {leadingAdornment && <span className="mk-input__adornment">{leadingAdornment}</span>}
      <input
        aria-invalid={invalid || undefined}
        className={cn(
          'mk-input',
          dense && 'mk-input--dense',
          invalid && 'mk-input--invalid',
          inputClassName,
        )}
        ref={ref}
        {...props}
      />
      {trailingAdornment && <span className="mk-input__adornment">{trailingAdornment}</span>}
    </span>
  );
});

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
  dense?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, invalid = false, dense = false, ...props },
  ref,
) {
  return (
    <textarea
      aria-invalid={invalid || undefined}
      className={cn(
        'mk-textarea',
        dense && 'mk-textarea--dense',
        invalid && 'mk-textarea--invalid',
        className,
      )}
      ref={ref}
      {...props}
    />
  );
});

export interface TimeInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  invalid?: boolean;
}

export const TimeInput = forwardRef<HTMLInputElement, TimeInputProps>(function TimeInput(
  { className, invalid = false, ...props },
  ref,
) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={cn('mk-time-input', invalid && 'mk-time-input--invalid', className)}
      ref={ref}
      type="time"
      {...props}
    />
  );
});

export interface CheckboxProps extends Omit<FieldControlProps, 'type'> {
  label?: ReactNode;
}

export function Checkbox({ className, label, invalid, ...props }: CheckboxProps) {
  return (
    <label className={cn('mk-check-control', className)}>
      <input
        aria-invalid={invalid || undefined}
        className="mk-checkbox"
        type="checkbox"
        {...props}
      />
      {label && <span>{label}</span>}
    </label>
  );
}

export interface RadioProps extends Omit<FieldControlProps, 'type' | 'invalid'> {
  label?: ReactNode;
}

export function Radio({ className, label, ...props }: RadioProps) {
  return (
    <label className={cn('mk-check-control', className)}>
      <input className="mk-radio" type="radio" {...props} />
      {label && <span>{label}</span>}
    </label>
  );
}

export interface SwitchProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: ReactNode;
}

export function Switch({ className, label, ...props }: SwitchProps) {
  return (
    <label className={cn('mk-switch-control', className)}>
      <input className="mk-switch" role="switch" type="checkbox" {...props} />
      <span aria-hidden="true" className="mk-switch__track">
        <span className="mk-switch__thumb" />
      </span>
      {label && <span>{label}</span>}
    </label>
  );
}
