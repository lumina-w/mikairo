import { AlertCircle } from 'lucide-react';
import type { LabelHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  const { htmlFor, ...rest } = props;
  return <label className={cn('mk-label', className)} htmlFor={htmlFor} {...rest} />;
}

export interface FieldLabelProps {
  id?: string;
  children: ReactNode;
  className?: string;
}

export function FieldLabel({ id, children, className }: FieldLabelProps) {
  return (
    <span className={cn('mk-field-label', className)} id={id}>
      {children}
    </span>
  );
}

export interface FieldMessageProps {
  id: string;
  tone?: 'helper' | 'error';
  children: ReactNode;
  className?: string;
}

export function FieldMessage({ id, tone = 'helper', children, className }: FieldMessageProps) {
  return (
    <p
      className={cn('mk-field-message', `mk-field-message--${tone}`, className)}
      id={id}
      role={tone === 'error' ? 'alert' : undefined}
    >
      {tone === 'error' && <AlertCircle aria-hidden="true" className="mk-field-message__icon" />}
      <span>{children}</span>
    </p>
  );
}

export interface RequiredNoteProps {
  children: ReactNode;
  className?: string;
}

export function RequiredNote({ children, className }: RequiredNoteProps) {
  return <span className={cn('mk-required-note', className)}>{children}</span>;
}

export function InlineError({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn('mk-inline-error', className)} role="alert">
      <AlertCircle aria-hidden="true" className="mk-field-message__icon" />
      {children}
    </span>
  );
}
