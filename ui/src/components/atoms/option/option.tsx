import { Check, type LucideIcon } from 'lucide-react';
import type { ComponentProps, MouseEvent, ReactNode } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { cn } from '@/lib/cn';

export type OptionSize = 'md' | 'sm';

/**
 * A disabled option stays in the list but ignores clicks; its reason is shown under the label and
 * read as part of the option's name, since the focus never reaches an option.
 */
export type OptionDisabledProps =
  | {
      /** Keeps the option in the list but unselectable; it then needs `disabledReason`. */
      disabled?: false;
      /** Why the option cannot be chosen, shown under its label and read with it. */
      disabledReason?: never;
    }
  | {
      /** Keeps the option in the list but unselectable; it then needs `disabledReason`. */
      disabled: true;
      /** Why the option cannot be chosen, shown under its label and read with it. */
      disabledReason: string;
    };

export type OptionProps = Omit<
  ComponentProps<'div'>,
  'aria-disabled' | 'aria-selected' | 'children' | 'onSelect' | 'role'
> &
  OptionDisabledProps & {
    /**
     * The row the keyboard is on: the listbox moves it with the arrow keys and points at its `id`
     * with `aria-activedescendant`. It gets the `action-subtle` fill.
     */
    active?: boolean;
    /** The label, passed by the product in its language, such as "Monday". */
    children: ReactNode;
    /** A second line under the label, in a smaller muted style, such as a city's offset. */
    description?: ReactNode;
    /** A Lucide icon before the label, imported from `lucide-react` by the product; decorative. */
    icon?: LucideIcon;
    /** Required: the listbox points at it with `aria-activedescendant`. */
    id: string;
    /** Runs with `value` when the option is clicked, unless it is disabled. */
    onSelect?: (value: string) => void;
    /** The chosen option: a check mark and a semibold label, exposed as `aria-selected`. */
    selected?: boolean;
    /** `md` is 48 px high, `sm` 44 px; both grow with a description. */
    size?: OptionSize;
    /** The value the listbox reports when this option is chosen. */
    value: string;
  };

const sizes: Record<OptionSize, string> = {
  md: 'min-h-(--mk-size-control-lg)',
  sm: 'min-h-(--mk-size-control-md)',
};

/**
 * One row of a listbox, such as the week start or the timezone of a select. The focus stays on
 * the listbox, which points at the active row with `aria-activedescendant`, so an option is never
 * tabbable. The chosen row shows a check mark and a semibold label, never colour alone.
 */
export function Option({
  active = false,
  children,
  className,
  description,
  disabled = false,
  disabledReason,
  icon,
  id,
  onClick,
  onSelect,
  selected = false,
  size = 'md',
  value,
  ...props
}: OptionProps) {
  return (
    // The listbox keeps the focus and the keys and points at this row with aria-activedescendant,
    // the ARIA listbox pattern, so the row is neither focusable nor listens to keys itself.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus
    <div
      {...props}
      id={id}
      role="option"
      aria-selected={selected}
      aria-disabled={disabled || undefined}
      data-value={value}
      data-active={active || undefined}
      className={cn(
        'flex w-full items-center gap-3 rounded-control px-3 py-2 text-left text-style-body text-fg transition-control',
        sizes[size],
        disabled ? 'cursor-not-allowed' : 'cursor-pointer hover:bg-surface-sunken',
        active && !disabled && 'bg-action-subtle hover:bg-action-subtle',
        className,
      )}
      onClick={(event: MouseEvent<HTMLDivElement>) => {
        if (disabled) return;
        onClick?.(event);
        onSelect?.(value);
      }}
    >
      {icon && (
        <Icon
          icon={icon}
          size="md"
          tone={disabled ? 'subtle' : 'muted'}
          className={cn(disabled && 'opacity-(--mk-opacity-disabled)')}
        />
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span
          className={cn(
            'truncate',
            selected && 'font-(weight:--mk-font-weight-semibold)',
            disabled && 'text-fg-subtle',
          )}
        >
          {children}
        </span>
        {description && <span className="text-style-caption text-fg-muted">{description}</span>}
        {disabled && disabledReason && (
          <span className="text-style-caption text-fg-subtle">{disabledReason}</span>
        )}
      </span>
      <span aria-hidden="true" className="inline-flex size-(--mk-size-icon-md) shrink-0">
        {selected && (
          <Icon
            icon={Check}
            size="md"
            className={disabled ? 'text-fg-subtle' : 'text-action-text'}
          />
        )}
      </span>
    </div>
  );
}
