import { Check } from 'lucide-react';
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  /** 36 px for filters, 44 px for setup choices. */
  size?: 36 | 44;
  /** Category filters draw a 1.5 px primary border when selected. */
  outlined?: boolean;
  showCheck?: boolean;
  icon?: ReactNode;
}

/** Selectable pill (Inputs: Chip / FilterChip). Exposes its state with aria-pressed. */
export const Chip = forwardRef<HTMLButtonElement, ChipProps>(function Chip(
  {
    selected = false,
    size = 36,
    outlined = false,
    showCheck = false,
    icon,
    className,
    children,
    type = 'button',
    ...props
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-pressed={selected}
      className={cn(
        'inline-flex flex-none items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition-colors duration-micro ease-kairo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        size === 44 ? 'min-h-tap' : 'min-h-9',
        selected
          ? cn(
              'bg-primary-soft font-semibold text-primary-soft-text',
              outlined ? 'border-1.5 border-primary' : 'border-transparent',
            )
          : 'border-border bg-sunken text-ink hover:bg-surface',
        className,
      )}
      {...props}
    >
      {selected && showCheck ? <Check size={14} strokeWidth={2} aria-hidden="true" /> : icon}
      {children}
    </button>
  );
});
