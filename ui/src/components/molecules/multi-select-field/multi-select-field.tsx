import { ChevronDown } from 'lucide-react';
import { type KeyboardEvent, type ReactElement, useEffect, useId, useRef, useState } from 'react';
import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { Icon } from '@/components/atoms/icon/icon';
import { Label } from '@/components/atoms/label/label';
import { Option, type OptionDisabledProps } from '@/components/atoms/option/option';
import { Popover } from '@/components/atoms/popover/popover';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { cn } from '@/lib/cn';

/** One choice of the list. A disabled one stays listed and needs `disabledReason`. */
export type MultiSelectFieldOption = OptionDisabledProps & {
  /** The category colour of an area, by name, such as `teal`: a decorative dot before the label. */
  color?: CategoryColor;
  /** The text shown and read, passed by the product in its language, such as "Health". */
  label: string;
  /** The value reported by `onValueChange`, unique within the list. */
  value: string;
};

/** A disabled field stays focusable so its tooltip can say why. */
export type MultiSelectFieldDisabledProps =
  | {
      /** Keeps the field focusable but closed; it then needs `disabledReason`. */
      disabled?: false;
      /** Why the field is disabled, shown in a tooltip on hover and on focus. */
      disabledReason?: never;
    }
  | {
      /** Keeps the field focusable but closed; it then needs `disabledReason`. */
      disabled: true;
      /** Why the field is disabled, shown in a tooltip on hover and on focus. */
      disabledReason: string;
    };

export type MultiSelectFieldProps = MultiSelectFieldDisabledProps & {
  /**
   * What nothing chosen means, such as "All": the text of the control then, and the first row of
   * the list, which clears the choices.
   */
  allLabel: string;
  /** Extra classes for the wrapper, such as its width in a grid; never to restyle it. */
  className?: string;
  /**
   * The text of the control with two or more chosen, such as `(count) => \`${count} areas\``;
   * without it the control lists their labels, cut to one line.
   */
  countLabel?: (count: number) => string;
  /** Opens the list on the first render, without moving the focus, as in previews. */
  defaultOpen?: boolean;
  /** The chosen values when the field manages its own; none without it. */
  defaultValue?: readonly string[];
  /** The id of the control; generated when left out. */
  id?: string;
  /** The visible label, passed by the product in its language, such as "Area". */
  label: string;
  /** Runs with every chosen value, in the order they were chosen; `[]` after the all row. */
  onValueChange?: (value: string[]) => void;
  /** The options, in the order they are listed. */
  options: readonly MultiSelectFieldOption[];
  /** The chosen values when the product owns them; pair it with `onValueChange`. */
  value?: readonly string[];
};

/** Lowercase and without accents, so "a" finds Área. */
function fold(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

const none: readonly string[] = [];

/**
 * A label, a select-only combobox and a list of Options in a Popover where several can be chosen,
 * such as the areas of a filter. A choice toggles its option and the list stays open; Escape, Tab
 * or a click outside closes it. The focus stays on the control, which points at the active option
 * with `aria-activedescendant`. Nothing chosen means all, the first row of the list.
 */
export function MultiSelectField({
  allLabel,
  className,
  countLabel,
  defaultOpen = false,
  defaultValue = none,
  disabled = false,
  disabledReason,
  id,
  label,
  onValueChange,
  options,
  value,
}: MultiSelectFieldProps) {
  const baseId = useId();
  const controlId = id ?? `${baseId}-control`;
  const labelId = `${baseId}-label`;
  const listboxId = `${baseId}-listbox`;
  const tooltipId = `${baseId}-reason`;
  const optionId = (index: number) => `${baseId}-option-${index}`;

  const [ownValue, setOwnValue] = useState(defaultValue);
  const current = value ?? ownValue;
  const [open, setOpen] = useState(defaultOpen && !disabled);
  // The row the keyboard is on: 0 is the all row, then the options in their order.
  const [active, setActive] = useState(0);
  const controlRef = useRef<HTMLDivElement>(null);
  const typeahead = useRef({ text: '', time: 0 });

  const labels = [allLabel, ...options.map((option) => option.label)];
  const chosen = options.filter((option) => current.includes(option.value));
  const [first, ...others] = chosen;
  const activeIndex = Math.min(active, options.length);
  const activeId = open ? optionId(activeIndex) : undefined;

  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView?.({ block: 'nearest' });
  }, [activeId]);

  const show = (next: boolean) => {
    if (disabled) return;
    if (next) setActive(first ? options.indexOf(first) + 1 : 0);
    setOpen(next);
  };

  /** Toggles the option of a row, or clears them all on the first one; the list stays open. */
  const toggle = (index: number) => {
    const option = options[index - 1];
    if (option?.disabled) return;
    const next = !option
      ? []
      : current.includes(option.value)
        ? current.filter((item) => item !== option.value)
        : [...current, option.value];
    setActive(index);
    if (value === undefined) setOwnValue(next);
    onValueChange?.(next);
  };

  // Typing letters jumps to the next row that starts with them, as a native select does.
  const typeAhead = (character: string) => {
    const now = Date.now();
    const state = typeahead.current;
    state.text = now - state.time > 500 ? character : state.text + character;
    state.time = now;
    const search = fold(state.text);
    const repeated = [...search].every((letter) => letter === search[0]);
    const prefix = repeated ? (search[0] ?? '') : search;
    // One letter moves on from the active row; more letters may still match it.
    const start = open ? activeIndex + (repeated ? 1 : 0) : 0;
    const match = labels
      .map((_, offset) => (start + offset) % labels.length)
      .find(
        (index) => !options[index - 1]?.disabled && fold(labels[index] ?? '').startsWith(prefix),
      );
    if (match !== undefined) setActive(match);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const { key } = event;
    if (disabled || event.altKey || event.ctrlKey || event.metaKey) return;
    const last = options.length;
    // The keys also stop on a disabled option, so its tooltip can say why.
    const moves: Record<string, number> = {
      ArrowDown: Math.min(last, activeIndex + 1),
      ArrowUp: Math.max(0, activeIndex - 1),
      End: last,
      Home: 0,
      PageDown: Math.min(last, activeIndex + 10),
      PageUp: Math.max(0, activeIndex - 10),
    };
    if (key === 'Tab') {
      setOpen(false);
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      if (open) toggle(activeIndex);
      else show(true);
    } else if (moves[key] !== undefined) {
      event.preventDefault();
      if (!open) show(true);
      if (open || key === 'Home' || key === 'End') setActive(moves[key]);
    } else if (key.length === 1) {
      if (!open) show(true);
      typeAhead(key);
    }
  };

  const text = !first
    ? allLabel
    : others.length > 0 && countLabel
      ? countLabel(chosen.length)
      : chosen.map((option) => option.label).join(', ');

  const control: ReactElement<{ 'aria-describedby'?: string }> = (
    <div
      ref={controlRef}
      id={controlId}
      role="combobox"
      tabIndex={0}
      aria-labelledby={labelId}
      aria-describedby={disabled ? tooltipId : undefined}
      aria-controls={open ? listboxId : undefined}
      aria-expanded={open}
      aria-haspopup="listbox"
      aria-activedescendant={activeId}
      aria-disabled={disabled || undefined}
      onKeyDown={onKeyDown}
      className={cn(
        'group flex h-control-md w-full items-center gap-2 rounded-control border border-border-control bg-surface px-3 text-left text-style-body text-fg transition-control',
        'focus-visible:outline-(length:--mk-border-width-focus) focus-visible:outline-offset-(--mk-offset-focus) focus-visible:outline-action focus-visible:outline-solid',
        disabled
          ? 'cursor-not-allowed bg-surface-sunken opacity-(--mk-opacity-disabled)'
          : 'cursor-pointer hover:border-fg-subtle',
      )}
    >
      {first?.color && others.length === 0 && <CategoryDot color={first.color} />}
      <span className="min-w-0 flex-1 truncate">{text}</span>
      <Icon
        icon={ChevronDown}
        size="md"
        tone="muted"
        className="shrink-0 transition-control group-aria-expanded:rotate-180"
      />
    </div>
  );

  return (
    <div className={cn('flex min-w-0 flex-col gap-1', className)}>
      <Label
        id={labelId}
        disabled={disabled}
        // The control is not a form element a label can point at, so a click on the label focuses it.
        onClick={() => controlRef.current?.focus()}
      >
        {label}
      </Label>
      {disabled ? (
        <Tooltip
          content={disabledReason ?? ''}
          id={tooltipId}
          describeChild={false}
          className="flex w-full"
        >
          {control}
        </Tooltip>
      ) : (
        <Popover
          label={label}
          open={open}
          matchAnchorWidth
          className="min-w-0 p-1"
          onOpenChange={show}
          // The focus stays on the control.
          onOpenAutoFocus={(event) => event.preventDefault()}
          trigger={control}
        >
          {/* A press on the list keeps the focus on the control. */}
          <div
            role="listbox"
            id={listboxId}
            tabIndex={-1}
            aria-labelledby={labelId}
            aria-multiselectable
            className="max-h-72 overflow-y-auto overscroll-contain scrollbar-brand"
            onMouseDown={(event) => event.preventDefault()}
          >
            <Option
              id={optionId(0)}
              value=""
              size="sm"
              selected={chosen.length === 0}
              active={activeIndex === 0}
              onPointerMove={() => setActive(0)}
              onSelect={() => toggle(0)}
            >
              {allLabel}
            </Option>
            {options.map((option, position) => {
              const index = position + 1;
              const disabledProps: OptionDisabledProps = option.disabled
                ? { disabled: true, disabledReason: option.disabledReason }
                : {};
              return (
                <Option
                  key={option.value}
                  {...disabledProps}
                  id={optionId(index)}
                  value={option.value}
                  size="sm"
                  selected={current.includes(option.value)}
                  active={activeIndex === index}
                  onPointerMove={() => {
                    if (!option.disabled) setActive(index);
                  }}
                  onSelect={() => toggle(index)}
                >
                  {option.color ? (
                    <span className="flex items-center gap-2">
                      <CategoryDot color={option.color} />
                      <span className="min-w-0 truncate">{option.label}</span>
                    </span>
                  ) : (
                    option.label
                  )}
                </Option>
              );
            })}
          </div>
        </Popover>
      )}
    </div>
  );
}
