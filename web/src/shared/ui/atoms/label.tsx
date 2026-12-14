import { AlertCircle } from 'lucide-react';
import type { LabelHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

/** Field label, 14/500 above the control. */
export function Label({ className, children, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label className={cn('text-sm font-medium text-ink', className)} {...props}>
      {children}
    </label>
  );
}

/** Helper or error text under a field; errors carry an icon, never color alone. */
export function FieldMessage({
  id,
  tone = 'helper',
  children,
}: {
  id: string;
  tone?: 'helper' | 'error';
  children: ReactNode;
}) {
  if (tone === 'error') {
    return (
      <p id={id} className="flex items-start gap-1.5 text-xs font-medium text-danger-text">
        <AlertCircle size={14} strokeWidth={1.75} aria-hidden="true" className="mt-px flex-none" />
        <span>{children}</span>
      </p>
    );
  }
  return (
    <p id={id} className="text-xs text-ink-2">
      {children}
    </p>
  );
}
