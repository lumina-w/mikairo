import { ChevronDown, Search, X } from 'lucide-react';
import { type KeyboardEvent, type ReactElement, useEffect, useId, useRef, useState } from 'react';
import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { Chip } from '@/components/atoms/chip/chip';
import {
  IconButton,
  type IconButtonDisabledProps,
} from '@/components/atoms/icon-button/icon-button';
import { Icon } from '@/components/atoms/icon/icon';
import { Input, type InputDisabledProps } from '@/components/atoms/input/input';
import { Label } from '@/components/atoms/label/label';
import { Option, type OptionDisabledProps } from '@/components/atoms/option/option';
import { Popover } from '@/components/atoms/popover/popover';
import { Text } from '@/components/atoms/text/text';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { cn } from '@/lib/cn';
import { usePhone } from '@/lib/use-phone';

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

/** Every text of the search, passed by the product in its language. */
export interface MultiSelectFieldSearchLabels {
  /** Names the list of what is chosen, under the field, such as "Chosen habits". */
  chosen: string;
  /** Shown and announced when no option matches, such as "No habit matches". */
  empty: string;
  /** What to do in the empty field, such as "Search a habit"; never a replacement for the label. */
  placeholder: string;
  /** Names the ✕ of a chosen option, such as `(label) => \`Remove ${label}\``. */
  remove: (label: string) => string;
  /** Announces how many options match, such as `(count) => \`${count} habits\``. */
  results?: (count: number) => string;
}

/** A filter says what nothing chosen means; a search shows what is chosen under the field. */
export type MultiSelectFieldSearchProps =
  | {
      /**
       * What nothing chosen means, such as "All": the text of the control then, and the first row
       * of the list, which clears the choices. Left out with `searchable`.
       */
      allLabel: string;
      /**
       * The text of the control with two or more chosen, such as `(count) => \`${count} areas\``;
       * without it the control lists their labels, cut to one line. Left out with `searchable`.
       */
      countLabel?: (count: number) => string;
      /**
       * Turns the control into a text field that narrows the list as the person types, with what is
       * chosen under it; it then needs `searchLabels`.
       */
      searchable?: false;
      /** The texts of the search, passed by the product; needed with `searchable`. */
      searchLabels?: never;
    }
  | {
      /**
       * What nothing chosen means, such as "All": the text of the control then, and the first row
       * of the list, which clears the choices. Left out with `searchable`.
       */
      allLabel?: never;
      /**
       * The text of the control with two or more chosen, such as `(count) => \`${count} areas\``;
       * without it the control lists their labels, cut to one line. Left out with `searchable`.
       */
      countLabel?: never;
      /**
       * Turns the control into a text field that narrows the list as the person types, with what is
       * chosen under it; it then needs `searchLabels`.
       */
      searchable: true;
      /** The texts of the search, passed by the product; needed with `searchable`. */
      searchLabels: MultiSelectFieldSearchLabels;
    };

type MultiSelectFieldBaseProps = MultiSelectFieldDisabledProps & {
  /** Extra classes for the wrapper, such as its width in a grid; never to restyle it. */
  className?: string;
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

export type MultiSelectFieldProps = MultiSelectFieldBaseProps & MultiSelectFieldSearchProps;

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
 * with `aria-activedescendant`. Nothing chosen means all, the first row of the list. With
 * `searchable` the control is a text field that narrows the list, for the many options of a form:
 * there is no all row, and each chosen option shows under the field with a ✕ that removes it.
 */
export function MultiSelectField(props: MultiSelectFieldProps) {
  return props.searchable ? <SearchMultiSelect {...props} /> : <FilterMultiSelect {...props} />;
}

function FilterMultiSelect({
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
}: MultiSelectFieldBaseProps & Extract<MultiSelectFieldSearchProps, { allLabel: string }>) {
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
  const typeAhead = (character: string, now: number) => {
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
      typeAhead(key, event.timeStamp);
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
          className="w-(--radix-popover-trigger-width) p-1"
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

/** The editable combobox: the text narrows the list and never holds the choices. */
function SearchMultiSelect({
  className,
  defaultOpen = false,
  defaultValue = none,
  disabled = false,
  disabledReason,
  id,
  label,
  onValueChange,
  options,
  searchLabels,
  value,
}: MultiSelectFieldBaseProps & Extract<MultiSelectFieldSearchProps, { searchable: true }>) {
  const baseId = useId();
  const controlId = id ?? `${baseId}-control`;
  const labelId = `${baseId}-label`;
  const listboxId = `${baseId}-listbox`;

  const [ownValue, setOwnValue] = useState(defaultValue);
  const current = value ?? ownValue;
  const [open, setOpen] = useState(defaultOpen && !disabled);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const sheetInputRef = useRef<HTMLInputElement>(null);
  const chosenRef = useRef<HTMLUListElement>(null);
  const openedByPerson = useRef(false);
  // On a phone the list is a sheet that covers the field, so the person types inside the sheet.
  const phone = usePhone();

  const matching = (text: string) => {
    const search = fold(text.trim());
    return options.filter((option) => fold(option.label).includes(search));
  };
  const shown = matching(query);
  const activeIndex = Math.min(active, shown.length - 1);
  const activeOption = shown[activeIndex];
  // By its place in all the options, so another option never takes the same id while filtering.
  const optionId = (option: MultiSelectFieldOption) =>
    `${baseId}-option-${String(options.indexOf(option))}`;
  const activeId = open && activeOption ? optionId(activeOption) : undefined;
  // In the order they were chosen, so a new one joins at the end and none moves.
  const chosen = current.flatMap((item) => options.find((option) => option.value === item) ?? []);

  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView?.({ block: 'nearest' });
  }, [activeId]);

  const show = (next: boolean) => {
    if (disabled || next === open) return;
    openedByPerson.current = next;
    setOpen(next);
    setActive(0);
    if (next) return;
    setQuery('');
    // The sheet takes its own field away with the focus in it.
    if (phone) inputRef.current?.focus();
  };

  const change = (next: string[]) => {
    if (value === undefined) setOwnValue(next);
    onValueChange?.(next);
  };

  /** Toggles an option; the list and the text stay, to go on choosing. */
  const toggle = (option: MultiSelectFieldOption | undefined) => {
    if (!option || option.disabled) return;
    setActive(shown.indexOf(option));
    change(
      current.includes(option.value)
        ? current.filter((item) => item !== option.value)
        : [...current, option.value],
    );
  };

  /** Takes a choice away and leaves the focus on the one beside it, or on the field. */
  const remove = (option: MultiSelectFieldOption, position: number) => {
    const buttons = chosenRef.current?.querySelectorAll('button');
    (buttons?.[position + 1] ?? buttons?.[position - 1] ?? inputRef.current)?.focus();
    change(current.filter((item) => item !== option.value));
  };

  const type = (text: string) => {
    show(true);
    setQuery(text);
    setActive(
      Math.max(
        0,
        matching(text).findIndex((option) => !option.disabled),
      ),
    );
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const { key } = event;
    if (disabled || event.altKey || event.ctrlKey || event.metaKey) return;
    // Enter also accepts the text of an input method, which chooses nothing yet.
    if (event.nativeEvent.isComposing) return;
    const last = Math.max(0, shown.length - 1);
    // Home, End and Space stay with the text, as in any field.
    const moves: Record<string, number> = {
      ArrowDown: Math.min(last, activeIndex + 1),
      ArrowUp: Math.max(0, activeIndex - 1),
      PageDown: Math.min(last, activeIndex + 10),
      PageUp: Math.max(0, activeIndex - 10),
    };
    if (key === 'Tab') {
      show(false);
    } else if (key === 'Enter') {
      // Never the form: Enter works on the list.
      event.preventDefault();
      if (open) toggle(activeOption);
      else show(true);
    } else if (moves[key] !== undefined) {
      event.preventDefault();
      if (open) setActive(moves[key]);
      else show(true);
    }
  };

  const disabledProps: InputDisabledProps = disabled
    ? { disabled: true, disabledReason: disabledReason ?? '' }
    : {};
  const combobox = {
    'aria-activedescendant': activeId,
    'aria-autocomplete': 'list',
    'aria-controls': open ? listboxId : undefined,
    'aria-expanded': open,
    autoComplete: 'off',
    onKeyDown,
    placeholder: searchLabels.placeholder,
    role: 'combobox',
    value: query,
  } as const;

  const field = (
    <>
      <Input
        {...combobox}
        {...disabledProps}
        ref={inputRef}
        id={controlId}
        type="text"
        // The person types in the sheet, so the keyboard waits for its field.
        inputMode={phone ? 'none' : undefined}
        // The text starts after the leading icon.
        className="[&_input]:ps-10"
        onChange={(event) => type(event.currentTarget.value)}
        onClick={(event) => {
          // A press on the text only opens: closing would be in the way of moving the caret.
          event.stopPropagation();
          show(true);
        }}
        trailing={
          <span className="flex pe-3">
            <Icon
              icon={ChevronDown}
              size="md"
              tone="muted"
              className={cn('transition-control', open && 'rotate-180')}
            />
          </span>
        }
      />
      <span
        className={cn(
          'pointer-events-none absolute inset-y-0 start-3 flex items-center text-fg-muted',
          disabled && 'opacity-(--mk-opacity-disabled)',
        )}
      >
        <Icon icon={Search} />
      </span>
    </>
  );

  return (
    <div className={cn('flex min-w-0 flex-col gap-1', className)}>
      <Label id={labelId} htmlFor={controlId} disabled={disabled}>
        {label}
      </Label>
      {disabled ? (
        <div className="relative flex w-full">{field}</div>
      ) : (
        <Popover
          label={label}
          open={open}
          matchAnchorWidth
          className="w-(--radix-popover-trigger-width) p-1"
          onOpenChange={show}
          // The focus stays on the field, or goes to the one of the sheet when a person opened it.
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            if (phone && openedByPerson.current) sheetInputRef.current?.focus();
          }}
          trigger={
            // The whole field opens the list; the text field inside says so, not this box.
            <div
              role="presentation"
              aria-controls={undefined}
              aria-expanded={undefined}
              aria-haspopup={undefined}
              className="relative flex w-full"
              onMouseDown={(event) => {
                if (event.target === inputRef.current) return;
                // A press on the chevron keeps the focus on the text.
                event.preventDefault();
                inputRef.current?.focus();
              }}
            >
              {field}
            </div>
          }
        >
          {phone && (
            <div className="p-1 pb-2">
              <Input
                {...combobox}
                ref={sheetInputRef}
                aria-label={label}
                type="text"
                onChange={(event) => type(event.currentTarget.value)}
              />
            </div>
          )}
          {/* A press on the list keeps the focus on the field. */}
          <div
            role="listbox"
            id={listboxId}
            tabIndex={-1}
            aria-labelledby={labelId}
            aria-multiselectable
            className="max-h-72 overflow-y-auto overscroll-contain scrollbar-brand"
            onMouseDown={(event) => event.preventDefault()}
          >
            {shown.map((option, index) => {
              const optionDisabled: OptionDisabledProps = option.disabled
                ? { disabled: true, disabledReason: option.disabledReason }
                : {};
              return (
                <Option
                  key={option.value}
                  {...optionDisabled}
                  id={optionId(option)}
                  value={option.value}
                  size="sm"
                  selected={current.includes(option.value)}
                  active={activeIndex === index}
                  onPointerMove={() => {
                    if (!option.disabled) setActive(index);
                  }}
                  onSelect={() => toggle(option)}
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
          <div role="status">
            {shown.length === 0 ? (
              <Text as="p" variant="bodySm" tone="muted" className="px-3 py-2">
                {searchLabels.empty}
              </Text>
            ) : (
              <VisuallyHidden>
                {query.trim() === '' ? '' : searchLabels.results?.(shown.length)}
              </VisuallyHidden>
            )}
          </div>
        </Popover>
      )}
      {chosen.length > 0 && (
        <ul
          ref={chosenRef}
          aria-label={searchLabels.chosen}
          className="m-0 mt-1 flex list-none flex-wrap gap-2 p-0"
        >
          {chosen.map((option, position) => {
            const reason = disabled ? disabledReason : option.disabled && option.disabledReason;
            const removeProps: IconButtonDisabledProps = reason
              ? { disabled: true, disabledReason: reason }
              : {};
            return (
              <li key={option.value} className="flex max-w-full min-w-0">
                <Chip kind="static" className="max-w-full min-w-0 shrink pe-0">
                  {option.color && <CategoryDot color={option.color} />}
                  <span className="min-w-0 truncate">{option.label}</span>
                  {/* 44 px in a chip of 36: it goes past it by half the gap between two rows. */}
                  <IconButton
                    variant="field"
                    shape="circle"
                    icon={X}
                    aria-label={searchLabels.remove(option.label)}
                    className="-my-1 -ms-3 shrink-0"
                    onClick={() => remove(option, position)}
                    {...removeProps}
                  />
                </Chip>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
