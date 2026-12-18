import { Eye, EyeOff } from 'lucide-react';
import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';
import { Input, Textarea } from '@/shared/ui/atoms/input';
import { FieldMessage, Label } from '@/shared/ui/atoms/label';

export interface FieldProps {
  label: ReactNode;
  error?: string | undefined;
  helper?: ReactNode;
  /** Shows "15/40" aligned right when maxLength is set. */
  showCounter?: boolean;
  dense?: boolean;
}

type TextFieldProps = FieldProps & InputHTMLAttributes<HTMLInputElement> & { trailing?: ReactNode };

/** Label, input, helper or error (with aria-invalid and aria-describedby) and an optional counter. */
export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  {
    label,
    error,
    helper,
    showCounter = false,
    dense = false,
    trailing,
    id,
    className,
    value,
    maxLength,
    ...props
  },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;
  const counter = showCounter && maxLength ? `${String(value ?? '').length}/${maxLength}` : null;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={inputId}>{label}</Label>
      <div className="relative">
        <Input
          ref={ref}
          id={inputId}
          dense={dense}
          value={value}
          maxLength={maxLength}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || helper ? messageId : undefined}
          className={trailing ? 'pr-12' : undefined}
          {...props}
        />
        {trailing ? (
          <div className="absolute inset-y-0 right-0.5 flex items-center">{trailing}</div>
        ) : null}
      </div>
      {error || helper || counter ? (
        <div className="flex items-start justify-between gap-3">
          {error ? (
            <FieldMessage id={messageId} tone="error">
              {error}
            </FieldMessage>
          ) : helper ? (
            <FieldMessage id={messageId}>{helper}</FieldMessage>
          ) : (
            <span />
          )}
          {counter ? (
            <span className="flex-none text-xs text-ink-2 tabular-nums">{counter}</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
});

/** TextField with a show and hide toggle (aria-pressed reflects visibility). */
export const PasswordField = forwardRef<
  HTMLInputElement,
  Omit<TextFieldProps, 'type' | 'trailing'>
>(function PasswordField(props, ref) {
  const { t } = useTranslation('auth');
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      ref={ref}
      type={visible ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          aria-pressed={visible}
          aria-label={visible ? t('login.hidePassword') : t('login.showPassword')}
          onClick={() => setVisible((v) => !v)}
          className="inline-flex size-tap items-center justify-center rounded-control text-ink-2 hover:bg-sunken focus-visible:outline-2 focus-visible:outline-primary"
        >
          {visible ? (
            <EyeOff size={20} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Eye size={20} strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>
      }
      {...props}
    />
  );
});

/** Multi-line field with the same label and message rules. */
export const TextAreaField = forwardRef<
  HTMLTextAreaElement,
  FieldProps & React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function TextAreaField(
  { label, error, helper, showCounter = false, id, className, value, maxLength, ...props },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;
  const counter = showCounter && maxLength ? `${String(value ?? '').length}/${maxLength}` : null;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={inputId}>{label}</Label>
      <Textarea
        ref={ref}
        id={inputId}
        value={value}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || helper ? messageId : undefined}
        {...props}
      />
      {error || helper || counter ? (
        <div className="flex items-start justify-between gap-3">
          {error ? (
            <FieldMessage id={messageId} tone="error">
              {error}
            </FieldMessage>
          ) : helper ? (
            <FieldMessage id={messageId}>{helper}</FieldMessage>
          ) : (
            <span />
          )}
          {counter ? (
            <span className="flex-none text-xs text-ink-2 tabular-nums">{counter}</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
});
