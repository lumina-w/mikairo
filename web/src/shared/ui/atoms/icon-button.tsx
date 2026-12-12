import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { focusRing } from '@/shared/ui/atoms/button';

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  label: string;
  icon: ReactNode;
}

/** Icon-only button with an accessible name; pair it with Tooltip for visual guidance. */
export function IconButton({ label, icon, className, type = 'button', ...props }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cn(
        'inline-flex size-10 flex-none items-center justify-center rounded-control text-ink-2 transition-colors duration-micro ease-kairo hover:bg-sunken hover:text-ink disabled:cursor-not-allowed disabled:opacity-45',
        focusRing,
        className,
      )}
      {...props}
    >
      {icon}
    </button>
  );
}
