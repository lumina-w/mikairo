import type { InputHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

interface FieldControlProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export interface TextInputProps extends FieldControlProps {
  leadingAdornment?: ReactNode;
  trailingAdornment?: ReactNode;
}

export function TextInput({
  className,
  invalid = false,
  leadingAdornment,
  trailingAdornment,
  ...props
}: TextInputProps) {
  return (
    <span className={cn('mk-input-wrap', className)}>
      {leadingAdornment && <span className="mk-input__adornment">{leadingAdornment}</span>}
      <input
        aria-invalid={invalid || undefined}
        className={cn('mk-input', invalid && 'mk-input--invalid')}
        {...props}
      />
      {trailingAdornment && <span className="mk-input__adornment">{trailingAdornment}</span>}
    </span>
  );
}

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
