import type { LucideIcon } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { Chip, type ChipDisabledProps, type ChipSize } from '@/components/atoms/chip/chip';
import { Text } from '@/components/atoms/text/text';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { FieldMessage } from '@/components/molecules/field-message/field-message';
import { cn } from '@/lib/cn';

export type ChipGroupSize = ChipSize;
export type ChipGroupSelectionMode = 'single' | 'multiple';

export interface ChipGroupOption {
  /**
   * The category color of a category filter, by name, such as `teal`: a decorative 8 px dot before
   * the label.
   */
  color?: CategoryColor;
  /** A Lucide icon before the label, imported from `lucide-react` by the product; decorative. */
  icon?: LucideIcon;
  /** The visible label of the chip, passed by the product in its language. */
  label: string;
  /** The value the group reports, unique within the group. */
  value: string;
}

/** One chip at a time, or none: a filter by one category or one setup choice. */
export interface ChipGroupSingleProps {
  /** The chip pressed first when the group is uncontrolled; none without it. */
  defaultValue?: string | null;
  max?: never;
  maxMessage?: never;
  /** Called with the value of the chip the person presses, or `null` when they press the all chip. */
  onValueChange?: (value: string | null) => void;
  /** `single` (the default) keeps one chip pressed; `multiple` lets several be pressed at once. */
  selectionMode?: 'single';
  /** The pressed chip when the group is controlled, `null` for none; pair it with `onValueChange`. */
  value?: string | null;
}

/** With `max`, the group stops at that many chips and says why in `maxMessage`. */
export type ChipGroupMaxProps =
  | {
      /** The most chips that can be pressed at once; at it the other chips are blocked. */
      max?: never;
      /** Why the other chips are blocked at the maximum, shown under the group and in their tooltip. */
      maxMessage?: never;
    }
  | {
      /** The most chips that can be pressed at once; at it the other chips are blocked. */
      max: number;
      /** Why the other chips are blocked at the maximum, shown under the group and in their tooltip. */
      maxMessage: string;
    };

/** Any number of chips, such as several categories to filter by. */
export type ChipGroupMultipleProps = ChipGroupMaxProps & {
  /** The chips pressed first when the group is uncontrolled; none without it. */
  defaultValue?: string[];
  /** Called with the pressed values, in the order they were pressed; `[]` after the all chip. */
  onValueChange?: (value: string[]) => void;
  /** `single` (the default) keeps one chip pressed; `multiple` lets several be pressed at once. */
  selectionMode: 'multiple';
  /** The pressed chips when the group is controlled; pair it with `onValueChange`. */
  value?: string[];
};

/** A disabled group keeps every chip focusable and inert, and says why in each tooltip. */
export type ChipGroupDisabledProps =
  | {
      /** Blocks every chip: they stay focusable but inert. It then needs `disabledReason`. */
      disabled?: false;
      /** Why the whole group is disabled, shown in the tooltip of each chip. */
      disabledReason?: never;
    }
  | {
      /** Blocks every chip: they stay focusable but inert. It then needs `disabledReason`. */
      disabled: true;
      /** Why the whole group is disabled, shown in the tooltip of each chip. */
      disabledReason: string;
    };

export type ChipGroupProps = (ChipGroupSingleProps | ChipGroupMultipleProps) &
  ChipGroupDisabledProps & {
    /** A small Button after the last chip, such as "New label"; it wraps with the chips. */
    action?: ReactNode;
    /**
     * The label of a first chip that clears the selection, such as "All"; it is pressed while no
     * other chip is. Without it there is no all chip.
     */
    allLabel?: string;
    /** Extra classes for layout, such as width or margin; never to restyle the component. */
    className?: string;
    /** What the chips choose, such as "Category"; shown above them and naming the group. */
    label: string;
    /** Hides the label on screen and keeps it as the name of the group, when a heading already says it. */
    labelHidden?: boolean;
    /** The chips, in the order they show. */
    options: readonly ChipGroupOption[];
    /** Draws the emphasis `action` border around the pressed chips, as the category filters do. */
    outlined?: boolean;
    /** `sm` (36 px, with a 44 px hit area) for filters; `md` (44 px) for setup choices. */
    size?: ChipGroupSize;
  };

const toList = (value: string | string[] | null | undefined) =>
  value == null ? [] : Array.isArray(value) ? value : [value];

/**
 * A labelled group of Chip toggle buttons that wraps onto new lines: the filters of a list or the
 * choices of a setup. In `single` mode pressing a chip moves the selection to it; in `multiple`
 * mode each chip toggles on its own, up to `max`. An optional all chip clears the selection.
 */
export function ChipGroup(props: ChipGroupProps) {
  const {
    action,
    allLabel,
    className,
    disabled = false,
    disabledReason,
    label,
    labelHidden = false,
    max,
    maxMessage,
    options,
    outlined = false,
    size = 'sm',
  } = props;
  const multiple = props.selectionMode === 'multiple';
  const id = useId();
  const labelId = `${id}-label`;
  const messageId = `${id}-message`;
  const [own, setOwn] = useState<string[]>(() => toList(props.defaultValue));
  const controlled = props.value !== undefined;
  const selected = controlled ? toList(props.value) : own;
  const atMax = multiple && max !== undefined && selected.length >= max;

  const commit = (next: string[]) => {
    if (!controlled) setOwn(next);
    if (props.selectionMode === 'multiple') props.onValueChange?.(next);
    else props.onValueChange?.(next[0] ?? null);
  };

  const press = (value: string, pressed: boolean) => {
    if (!multiple) {
      // A single group moves the selection; pressing the pressed chip keeps it.
      if (pressed) commit([value]);
      return;
    }
    commit(pressed ? [...selected, value] : selected.filter((item) => item !== value));
  };

  // The maximum blocks only the option chips that are not pressed; never the all chip.
  const blocked = (pressed: boolean, all = false): ChipDisabledProps => {
    if (disabled && disabledReason) return { disabled: true, disabledReason };
    if (atMax && !all && !pressed && maxMessage)
      return { disabled: true, disabledReason: maxMessage };
    return {};
  };

  const chip = { outlined, size };

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {labelHidden ? (
        <VisuallyHidden id={labelId}>{label}</VisuallyHidden>
      ) : (
        <Text as="span" variant="label" id={labelId}>
          {label}
        </Text>
      )}
      <div
        role="group"
        aria-labelledby={labelId}
        aria-describedby={atMax ? messageId : undefined}
        className="flex flex-wrap items-center gap-2"
      >
        {allLabel !== undefined && (
          <Chip
            {...chip}
            {...blocked(selected.length === 0, true)}
            selected={selected.length === 0}
            onSelectedChange={(pressed) => {
              if (pressed) commit([]);
            }}
          >
            {allLabel}
          </Chip>
        )}
        {options.map((option) => {
          const pressed = selected.includes(option.value);
          return (
            <Chip
              key={option.value}
              {...chip}
              {...blocked(pressed)}
              icon={option.icon}
              selected={pressed}
              data-value={option.value}
              onSelectedChange={(next) => press(option.value, next)}
            >
              {option.color && <CategoryDot color={option.color} />}
              {option.label}
            </Chip>
          );
        })}
        {action}
      </div>
      {max !== undefined && (
        <div aria-live="polite" data-part="max-message">
          {atMax && maxMessage && <FieldMessage id={messageId}>{maxMessage}</FieldMessage>}
        </div>
      )}
    </div>
  );
}
