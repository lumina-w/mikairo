import { Asterisk } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { cn } from '@/lib/cn';

export interface LabelProps extends ComponentProps<'label'> {
  /** Softens the label with its unavailable field, to `fg-subtle`, which still reads at 4.5:1. */
  disabled?: boolean;
  /**
   * Adds a red asterisk after the text. It is hidden from assistive technology: the control's own
   * `required` attribute is what a screen reader announces.
   */
  required?: boolean;
}

export function Label({
  children,
  className,
  disabled = false,
  required = false,
  ...props
}: LabelProps) {
  return (
    <label
      className={cn(
        'inline-flex items-baseline gap-1 text-style-label text-fg',
        disabled && 'cursor-not-allowed text-fg-subtle',
        className,
      )}
      {...props}
    >
      {children}
      {required && (
        <span data-required className="inline-flex self-center">
          <Icon icon={Asterisk} size="xs" tone="danger" />
        </span>
      )}
    </label>
  );
}
