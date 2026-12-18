import type { LucideIcon } from 'lucide-react';
import type { ComponentProps, MouseEvent } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { Spinner } from '@/components/atoms/spinner/spinner';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { cn } from '@/lib/cn';

export type IconButtonShape = 'square' | 'circle';
export type IconButtonVariant = 'field' | 'ghost' | 'secondary';

/** A disabled icon button always says why, in a tooltip shown on hover and focus. */
export type IconButtonDisabledProps =
  { disabled?: false; disabledReason?: never } | { disabled: true; disabledReason: string };

/**
 * A loading icon button shows a spinner in place of its icon, is disabled until the action ends
 * and says what is running in a tooltip.
 */
export type IconButtonLoadingProps =
  { loading?: false; loadingReason?: never } | { loading: true; loadingReason: string };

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
  icon: LucideIcon;
  /** Makes it a toggle: sets `aria-pressed`. Leave it out for a plain action. */
  pressed?: boolean;
  /** The icon while `pressed`, such as EyeOff for Eye; the two cross-fade. */
  pressedIcon?: LucideIcon;
  shape?: IconButtonShape;
  /**
   * `field` is only for a control inside a field, such as an Input's password toggle: it has
   * no fill in any state, so it never covers the field.
   */
  variant?: IconButtonVariant;
}

const variantClasses: Record<IconButtonVariant, string> = {
  field: 'bg-transparent text-fg-muted not-data-inactive:hover:text-fg',
  ghost:
    'bg-transparent text-fg-muted not-data-inactive:hover:bg-surface-sunken not-data-inactive:hover:text-fg not-data-inactive:active:bg-surface-sunken',
  secondary:
    'border border-border-control bg-surface text-fg not-data-inactive:hover:bg-surface-sunken not-data-inactive:active:bg-surface-sunken',
};

const pressedClasses: Record<IconButtonVariant, string> = {
  field: 'text-fg',
  ghost: 'bg-action-subtle text-action-text',
  secondary: 'bg-action-subtle text-action-text',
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
