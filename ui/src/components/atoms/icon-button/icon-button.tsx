import type { LucideIcon } from 'lucide-react';
import type { ComponentProps, MouseEvent } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { Spinner } from '@/components/atoms/spinner/spinner';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { cn } from '@/lib/cn';

export type IconButtonShape = 'square' | 'circle';
export type IconButtonVariant = 'danger' | 'field' | 'ghost' | 'secondary' | 'toast';

/** A disabled icon button always says why, in a tooltip shown on hover and focus. */
export type IconButtonDisabledProps =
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
 * A loading icon button shows a spinner in place of its icon, is disabled until the action ends
 * and says what is running in a tooltip.
 */
export type IconButtonLoadingProps =
  | { loading?: false; loadingReason?: never }
  | {
      /**
       * Shows a Spinner in place of the icon, sets `aria-busy` and `aria-disabled` and ignores
       * clicks until the action ends. Pair it with `loadingReason`.
       */
      loading: true;
      /** What is running, shown by a Tooltip on hover and focus and read as its description. */
      loadingReason: string;
    };

export type IconButtonProps = Omit<
  ComponentProps<'button'>,
  'aria-label' | 'children' | 'disabled'
> &
  IconButtonDisabledProps &
  IconButtonLoadingProps &
  IconButtonOwnProps;

interface IconButtonOwnProps {
  /** The accessible name: an icon button has no visible text. */
  'aria-label': string;
  /**
   * The Lucide icon, the only visible content, drawn by Icon at `md` and hidden from assistive
   * technology.
   */
  icon: LucideIcon;
  /**
   * Makes it a toggle: sets `aria-pressed` and the pressed colours of the variant. Leave it out
   * for a plain action; `false` is a toggle that is off.
   */
  pressed?: boolean;
  /** The icon while `pressed`, such as EyeOff for Eye; the two cross-fade. */
  pressedIcon?: LucideIcon;
  /** `square` with the `control` radius, or `circle` with the `full` radius; both are 44 px. */
  shape?: IconButtonShape;
  /**
   * `ghost` (the default) has no fill until hover; `secondary` is outlined on a surface.
   * `danger` is a ghost in the danger roles, for an action that deletes, such as a trash icon.
   * `field` is only for a control inside a field, such as an Input's password toggle: it has
   * no fill in any state, so it never covers the field. `toast` is only the close button of a
   * Toast, on its inverse surface.
   */
  variant?: IconButtonVariant;
}

const variantClasses: Record<IconButtonVariant, string> = {
  danger:
    'bg-transparent text-danger-text not-data-inactive:hover:bg-danger-subtle not-data-inactive:active:bg-danger-subtle',
  field: 'bg-transparent text-fg-muted not-data-inactive:hover:text-fg',
  ghost:
    'bg-transparent text-fg-muted not-data-inactive:hover:bg-surface-sunken not-data-inactive:hover:text-fg not-data-inactive:active:bg-surface-sunken',
  secondary:
    'border border-border-control bg-surface text-fg not-data-inactive:hover:bg-surface-sunken not-data-inactive:active:bg-surface-sunken',
  toast:
    'bg-transparent text-toast-action-text focus-visible:outline-toast-action-text not-data-inactive:hover:bg-toast-action-subtle not-data-inactive:active:bg-toast-action-subtle',
};

const pressedClasses: Record<IconButtonVariant, string> = {
  danger: 'bg-danger-subtle',
  field: 'text-fg',
  ghost: 'bg-action-subtle text-action-text',
  secondary: 'bg-action-subtle text-action-text',
  toast: 'bg-toast-action-subtle',
};

/** The glyph, or two glyphs that cross-fade on `pressed`, so the swap eases in and out. */
function Glyph({
  icon,
  pressed,
  pressedIcon,
}: Pick<IconButtonOwnProps, 'icon' | 'pressed' | 'pressedIcon'>) {
  if (!pressedIcon) return <Icon icon={icon} />;
  return (
    <span className="relative inline-flex">
      <Icon
        icon={icon}
        className={cn(
          'transition-control',
          pressed ? 'scale-75 opacity-0' : 'scale-100 opacity-100',
        )}
      />
      <Icon
        icon={pressedIcon}
        className={cn(
          'absolute inset-0 transition-control',
          pressed ? 'scale-100 opacity-100' : 'scale-75 opacity-0',
        )}
      />
    </span>
  );
}

export function IconButton({
  className,
  disabled = false,
  disabledReason,
  icon,
  loading = false,
  loadingReason,
  onClick,
  pressed,
  pressedIcon,
  shape = 'square',
  type = 'button',
  variant = 'ghost',
  ...props
}: IconButtonProps) {
  const inactive = disabled || loading;
  const button = (
    <button
      type={type}
      aria-busy={loading || undefined}
      aria-disabled={inactive || undefined}
      aria-pressed={pressed}
      data-inactive={inactive || undefined}
      className={cn(
        'inline-flex size-tap shrink-0 cursor-pointer items-center justify-center transition-control not-data-inactive:active:scale-[0.94]',
        shape === 'circle' ? 'rounded-full' : 'rounded-control',
        variantClasses[variant],
        pressed && pressedClasses[variant],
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
      {loading ? <Spinner /> : <Glyph icon={icon} pressed={pressed} pressedIcon={pressedIcon} />}
    </button>
  );
  const reason = disabled ? disabledReason : loading ? loadingReason : undefined;
  if (!reason) return button;
  return <Tooltip content={reason}>{button}</Tooltip>;
}
