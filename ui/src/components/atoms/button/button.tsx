import { ChevronDown, type LucideIcon } from 'lucide-react';
import type { ComponentProps, MouseEvent, ReactNode } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { Spinner } from '@/components/atoms/spinner/spinner';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { cn } from '@/lib/cn';

export type ButtonSize = 'sm' | 'md' | 'lg';
export type ButtonVariant =
  'primary' | 'secondary' | 'soft' | 'ghost' | 'danger' | 'dangerGhost' | 'toast';

/**
 * Filled and outlined buttons always lead with an icon, except the one that opens a menu, which ends
 * with its arrow; the ghost variants never carry one.
 */
export type ButtonIconProps =
  | {
      /**
       * The Lucide icon before the label, drawn by Icon at `sm`; required on `primary`,
       * `secondary`, `soft` and `danger`, not accepted on `ghost`, `dangerGhost` and `toast`.
       */
      icon: LucideIcon;
      menu?: never;
      /**
       * `primary` for the main action, `secondary` for the others, `soft` for an action inside the
       * content of a form or a step, `danger` to destroy.
       */
      variant?: 'primary' | 'secondary' | 'soft' | 'danger';
    }
  | {
      icon?: never;
      /**
       * Ends the button with the arrow of SelectField, for a label that is the current choice of the
       * Menu it opens, such as a year. Only on `secondary`, in place of the icon.
       */
      menu: true;
      variant: 'secondary';
    }
  | {
      icon?: never;
      menu?: never;
      /**
       * `ghost` and `dangerGhost` for low-emphasis actions; `toast` is only the Undo of a
       * Toast, on its inverse surface.
       */
      variant: 'ghost' | 'dangerGhost' | 'toast';
    };

/** A disabled button always says why, in a tooltip shown on hover and focus. */
export type ButtonDisabledProps =
  | { disabled?: false; disabledReason?: never }
  | {
      /**
       * Keeps the button focusable and named but inactive: it sets `aria-disabled`, not the native
       * attribute, and ignores clicks. Pair it with `disabledReason`.
       */
      disabled: true;
      /**
       * Why the button is disabled, shown by a Tooltip on hover and focus and read as its
       * description.
       */
      disabledReason: string;
    };

/**
 * A loading button shows a spinner in place of the icon, keeps its label, is disabled until the
 * action ends and says what is running in a tooltip.
 */
export type ButtonLoadingProps =
  | { loading?: false; loadingReason?: never }
  | {
      /**
       * Shows a Spinner in place of the icon (also on the variants without one), sets `aria-busy`
       * and `aria-disabled` and ignores clicks until the action ends. Pair it with `loadingReason`.
       */
      loading: true;
      /** What is running, shown by a Tooltip on hover and focus and read as its description. */
      loadingReason: string;
    };

export type ButtonProps = Omit<ComponentProps<'button'>, 'disabled'> &
  ButtonIconProps &
  ButtonDisabledProps &
  ButtonLoadingProps & {
    /** The label, passed by the product in its language. */
    children?: ReactNode;
    /**
     * Stretches the button, and the Tooltip wrapper of a disabled or loading one, to the width of
     * its container.
     */
    fullWidth?: boolean;
    /** The height: `sm` 36, `md` 44 or `lg` 48 px; `sm` keeps a 44 px hit area. */
    size?: ButtonSize;
  };

const variantClasses: Record<ButtonVariant, string> = {
  danger:
    'bg-danger-strong text-on-danger not-data-inactive:hover:bg-danger-hover not-data-inactive:active:bg-danger-hover',
  dangerGhost:
    'bg-transparent text-danger-text not-data-inactive:hover:bg-danger-subtle not-data-inactive:active:bg-danger-subtle',
  ghost:
    'bg-transparent text-action-text not-data-inactive:hover:bg-action-subtle not-data-inactive:active:bg-action-subtle',
  toast:
    'bg-transparent text-toast-action-text focus-visible:outline-toast-action-text not-data-inactive:hover:bg-toast-action-subtle not-data-inactive:active:bg-toast-action-subtle',
  primary:
    'bg-action text-on-action not-data-inactive:hover:bg-action-hover not-data-inactive:active:bg-action-hover',
  secondary:
    'border border-border-control bg-surface text-fg not-data-inactive:hover:bg-surface-sunken not-data-inactive:active:bg-surface-sunken',
  soft: 'border border-transparent bg-action-subtle text-action-text not-data-inactive:hover:border-action not-data-inactive:active:border-action',
};

const sizeClasses: Record<ButtonSize, string> = {
  // The small size keeps a 44 px hit area around its 36 px box.
  sm: "h-control-sm px-3 before:absolute before:inset-x-0 before:top-1/2 before:h-tap before:-translate-y-1/2 before:content-['']",
  md: 'h-control-md px-4',
  lg: 'h-control-lg px-5',
};

export function Button({
  children,
  className,
  disabled = false,
  disabledReason,
  fullWidth = false,
  icon,
  loading = false,
  loadingReason,
  menu,
  onClick,
  size = 'md',
  type = 'button',
  variant = 'primary',
  ...props
}: ButtonProps) {
  const inactive = disabled || loading;
  const ghost = variant === 'ghost' || variant === 'dangerGhost' || variant === 'toast';
  const button = (
    <button
      type={type}
      aria-busy={loading || undefined}
      aria-disabled={inactive || undefined}
      data-inactive={inactive || undefined}
      className={cn(
        'relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-inline rounded-control text-style-control font-(weight:--mk-font-weight-semibold) whitespace-nowrap transition-control not-data-inactive:active:scale-[0.97]',
        variantClasses[variant],
        sizeClasses[size],
        fullWidth && 'w-full',
        menu && 'group',
        inactive && 'opacity-(--mk-opacity-disabled)',
        disabled && 'cursor-not-allowed',
        loading && 'cursor-progress',
        className,
      )}
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        if (inactive) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
      {...props}
    >
      {loading ? <Spinner size="sm" /> : !ghost && icon && <Icon icon={icon} size="sm" />}
      {children}
      {menu && (
        <Icon
          icon={ChevronDown}
          size="sm"
          className="shrink-0 transition-control group-aria-expanded:rotate-180"
        />
      )}
    </button>
  );
  const reason = disabled ? disabledReason : loading ? loadingReason : undefined;
  if (!reason) return button;
  return (
    <Tooltip content={reason} className={fullWidth ? 'w-full' : undefined}>
      {button}
    </Tooltip>
  );
}
