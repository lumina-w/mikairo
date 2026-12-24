import { Check, type LucideIcon } from 'lucide-react';
import { type ComponentProps, type MouseEvent, type ReactNode, useState } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { cn } from '@/lib/cn';

export type ChipSize = 'sm' | 'md';
export type ChipKind = 'toggle' | 'static';

/** A disabled chip always says why, in a tooltip shown on hover and focus. */
export type ChipDisabledProps =
  | {
      /** Keeps the chip focusable but inert; it then needs `disabledReason`. */
      disabled?: false;
      /** Why the chip is disabled, shown in a tooltip on hover and on focus. */
      disabledReason?: never;
    }
  | {
      /**
       * Keeps the chip focusable and named but inert: it sets `aria-disabled`, not the native
       * attribute, and ignores clicks. Pair it with `disabledReason`.
       */
      disabled: true;
      /** Why the chip is disabled, shown by a Tooltip on hover and focus and read as its description. */
      disabledReason: string;
    };

/** A toggle chip is a `button` with `aria-pressed`: a filter or a setup choice. */
export type ChipToggleProps = Omit<
  ComponentProps<'button'>,
  'aria-pressed' | 'children' | 'disabled' | 'type'
> &
  ChipDisabledProps & {
    /** The starting state when the chip is uncontrolled; not selected by default. */
    defaultSelected?: boolean;
    /** `toggle` (the default) is a button the person presses; `static` only shows a value. */
    kind?: 'toggle';
    /** Runs with the new state when the chip is pressed, unless it is disabled. */
    onSelectedChange?: (selected: boolean) => void;
    /**
     * Draws the emphasis `action` border around a selected chip, as the category filters do, so
     * the selection shows in its outline and not only in its fill.
     */
    outlined?: boolean;
    /**
     * The pressed state when the chip is controlled, exposed as `aria-pressed`: the
     * `action-subtle` fill, the `action-text` label and a check mark at the start, in place of
     * the `icon`, so the selection never rests on colour alone.
     */
    selected?: boolean;
  };

/** A static chip is a `span` that shows a value, such as a category, and is never pressed. */
export type ChipStaticProps = Omit<ComponentProps<'span'>, 'children'> & {
  defaultSelected?: never;
  disabled?: never;
  disabledReason?: never;
  /** `static` shows a value and takes no input; it has no pressed or disabled state. */
  kind: 'static';
  onSelectedChange?: never;
  outlined?: never;
  selected?: never;
};

export type ChipProps = (ChipToggleProps | ChipStaticProps) & {
  /** The label, passed by the product in its language, such as "Work" or "50/10". */
  children: ReactNode;
  /** A Lucide icon before the label, imported from `lucide-react` by the product; decorative. */
  icon?: LucideIcon;
  /**
   * `sm` is 36 px high for the filters, with a 44 px hit area; `md` is 44 px high for the setup
   * choices.
   */
  size?: ChipSize;
};

const sizeClasses: Record<ChipSize, string> = {
  sm: 'h-control-sm px-3 text-caption font-(weight:--mk-font-weight-medium)',
  md: 'h-control-md px-4 text-sm font-(weight:--mk-font-weight-semibold)',
};

const base =
  'relative inline-flex shrink-0 items-center gap-1.5 rounded-full border whitespace-nowrap transition-control';

/**
 * A short label in a rounded pill. As a toggle it is a filter or a setup choice the person
 * presses on and off (`aria-pressed`); as a static chip it only shows a value.
 */
export function Chip(props: ChipProps) {
  if (props.kind === 'static') {
    const { children, className, icon, kind, size = 'sm', ...rest } = props;
    void kind;
    return (
      <span
        {...rest}
        className={cn(base, sizeClasses[size], 'border-border bg-surface text-fg', className)}
      >
        {icon && <Icon icon={icon} size="sm" />}
        {children}
      </span>
    );
  }
  return <ToggleChip {...props} />;
}

function ToggleChip({
  children,
  className,
  defaultSelected = false,
  disabled = false,
  disabledReason,
  icon,
  kind,
  onClick,
  onSelectedChange,
  outlined = false,
  selected: selectedProp,
  size = 'sm',
  ...props
}: ChipToggleProps & Pick<ChipProps, 'children' | 'icon' | 'size'>) {
  void kind;
  const [uncontrolled, setUncontrolled] = useState(defaultSelected);
  const selected = selectedProp ?? uncontrolled;
  // A selected chip always leads with the check, so the selection is a shape and not only a fill.
  const leading = selected ? Check : icon;

  const button = (
    <button
      {...props}
      type="button"
      aria-pressed={selected}
      aria-disabled={disabled || undefined}
      data-selected={selected || undefined}
      className={cn(
        base,
        sizeClasses[size],
        // The 36 px chip keeps a 44 px hit area around it.
        size === 'sm' &&
          "before:absolute before:inset-x-0 before:top-1/2 before:h-tap before:-translate-y-1/2 before:content-['']",
        selected
          ? cn(
              'bg-action-subtle text-action-text',
              outlined
                ? 'border-(length:--mk-border-width-emphasis) border-action'
                : 'border-transparent',
            )
          : cn('border-border bg-surface text-fg', !disabled && 'hover:bg-surface-sunken'),
        'focus-visible:outline-(length:--mk-border-width-focus) focus-visible:outline-offset-(--mk-offset-focus) focus-visible:outline-action focus-visible:outline-solid',
        disabled ? 'cursor-not-allowed opacity-(--mk-opacity-disabled)' : 'cursor-pointer',
        className,
      )}
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        if (disabled) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
        if (event.defaultPrevented) return;
        if (selectedProp === undefined) setUncontrolled(!selected);
        onSelectedChange?.(!selected);
      }}
    >
      {leading && <Icon icon={leading} size="sm" />}
      {children}
    </button>
  );

  if (!disabled || !disabledReason) return button;
  return <Tooltip content={disabledReason}>{button}</Tooltip>;
}
