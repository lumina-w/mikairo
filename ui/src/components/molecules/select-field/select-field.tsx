import { ChevronDown } from 'lucide-react';
import {
  type KeyboardEvent,
  type ReactElement,
  type Ref,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { Input } from '@/components/atoms/input/input';
import { Label } from '@/components/atoms/label/label';
import { Option, type OptionDisabledProps } from '@/components/atoms/option/option';
import { Popover } from '@/components/atoms/popover/popover';
import { Spinner } from '@/components/atoms/spinner/spinner';
import { Text } from '@/components/atoms/text/text';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { FieldMessage } from '@/components/molecules/field-message/field-message';
import { cn } from '@/lib/cn';

/** One choice of the list. A disabled one stays listed and needs `disabledReason`. */
export type SelectFieldOption = OptionDisabledProps & {
  /** A second line under the label, such as a timezone's offset; the filter searches it too. */
  description?: string;
  /** The heading of the group the option sits in, such as a region; options keep their order. */
  group?: string;
  /** The text shown and read, passed by the product in its language, such as "Monday". */
  label: string;
  /** The language of a label written in another language, such as `es` for Español. */
  lang?: string;
  /** The value reported by `onValueChange` and sent with the form. */
  value: string;
};

/** Every text of the SelectField's list, passed by the product in its language. */
export interface SelectFieldLabels {
  /** Shown when no option matches the filter, such as "No timezone matches". */
  empty: string;
  /** Names the filter input, such as "Search timezone". Needed with `filterable`. */
  filter?: string;
  /** Announced while the options load, such as "Loading…". */
  loading?: string;
  /** Announces how many options match the filter, such as `(count) => \`${count} results\``. */
  results?: (count: number) => string;
}

/**
 * A filterable list needs the filter's name and the result count; a plain one types ahead
 * instead.
 */
export type SelectFieldFilterProps =
  | {
      /** Adds a search input at the top of the list that narrows the options as the person types. */
      filterable?: false;
      /** Decides whether an option matches the typed text; needs `filterable`. */
      filterFn?: never;
      /** The texts of the list, passed by the product in its language. */
      labels: SelectFieldLabels;
    }
  | {
      /** Adds a search input at the top of the list that narrows the options as the person types. */
      filterable: true;
      /**
       * Decides whether an option matches the typed text. By default the label and the
       * description contain it, ignoring case and accents.
       */
      filterFn?: (option: SelectFieldOption, query: string) => boolean;
      /** The texts of the list; `filter` and `results` are required with `filterable`. */
      labels: SelectFieldLabels & Required<Pick<SelectFieldLabels, 'filter' | 'results'>>;
    };

/** A disabled select stays focusable so its tooltip can say why. */
export type SelectFieldDisabledProps =
  | {
      /** Keeps the select focusable but closed; it then needs `disabledReason`. */
      disabled?: false;
      /** Why the select is disabled, shown in a tooltip on hover and on focus. */
      disabledReason?: never;
    }
  | {
      /** Keeps the select focusable but closed; it then needs `disabledReason`. */
      disabled: true;
      /** Why the select is disabled, shown in a tooltip on hover and on focus. */
      disabledReason: string;
    };

export type SelectFieldProps = SelectFieldFilterProps &
  SelectFieldDisabledProps & {
    /** Extra classes for the wrapper, such as its width in a grid; never to restyle it. */
    className?: string;
    /** Opens the list on the first render, without moving the focus, as in previews. */
    defaultOpen?: boolean;
    /** The chosen value when the field manages its own value. */
    defaultValue?: string;
    /** A message under the field when the value is wrong; it sets `aria-invalid`. */
    error?: string;
    /** What the person needs to know to choose, in one sentence, under the field. */
    hint?: string;
    /** The id of the select's control; generated when left out. */
    id?: string;
    /** The visible label, passed by the product in its language, such as "Timezone". */
    label: string;
    /** Shows a spinner in the list while its options load. */
    loading?: boolean;
    /** The name the chosen value is sent with in a form, in a hidden input. */
    name?: string;
    /** Runs with the value of the option the person chooses. */
    onValueChange?: (value: string) => void;
    /**
     * The word that marks an optional field, such as "(optional)", in the product's language: muted
     * after the text and read with it. Left out of a `required` field.
     */
    optionalLabel?: string;
    /** The options, in the order they are listed. */
    options: SelectFieldOption[];
    /** Shown in `fg-subtle` while nothing is chosen, such as "Choose a timezone". */
    placeholder: string;
    /** The control element, such as the one react-hook-form focuses on an error. */
    ref?: Ref<HTMLDivElement>;
    /** Marks the label with a red asterisk and the control with `aria-required`. */
    required?: boolean;
    /** The chosen value when the product owns it; pair it with `onValueChange`. */
    value?: string;
  };

/** Lowercase and without accents, so "bogota" finds Bogotá. */
function fold(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

function defaultFilter(option: SelectFieldOption, query: string) {
  return fold(`${option.label} ${option.description ?? ''}`).includes(fold(query.trim()));
}

interface Section {
  /** The group heading, or none for options outside a group. */
  group?: string;
  options: SelectFieldOption[];
}

/** Groups gather their options where the group first appears; the list order stays readable. */
function sections(options: SelectFieldOption[]): Section[] {
  const result: Section[] = [];
  const byGroup = new Map<string, Section>();
  for (const option of options) {
    if (option.group === undefined) {
      const last = result.at(-1);
      if (last && last.group === undefined) last.options.push(option);
      else result.push({ options: [option] });
      continue;
    }
    const existing = byGroup.get(option.group);
    if (existing) existing.options.push(option);
    else {
      const section = { group: option.group, options: [option] };
      byGroup.set(option.group, section);
      result.push(section);
    }
  }
  return result;
}

/**
 * A label, a select-only combobox and its list of Options in a Popover, with an optional filter,
 * a hint and an error. It follows the ARIA select-only combobox pattern: the focus stays on the
 * control (or on the filter), which points at the active option with `aria-activedescendant`.
 */
export function SelectField({
  className,
  defaultOpen = false,
  defaultValue,
  disabled = false,
  disabledReason,
  error,
  filterFn,
  filterable = false,
  hint,
  id,
  label,
  labels,
  loading = false,
  name,
  onValueChange,
  optionalLabel,
  options,
  placeholder,
  ref,
  required = false,
  value,
}: SelectFieldProps) {
  const baseId = useId();
  const controlId = id ?? `${baseId}-control`;
  const labelId = `${baseId}-label`;
  const listboxId = `${baseId}-listbox`;
  const hintId = `${baseId}-hint`;
  const errorId = `${baseId}-error`;
  const tooltipId = `${baseId}-reason`;
  const optionId = (index: number) => `${baseId}-option-${index}`;

  const [ownValue, setOwnValue] = useState(defaultValue);
  const current = value === undefined ? ownValue : value;
  const [open, setOpen] = useState(defaultOpen && !disabled);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<string | undefined>(defaultOpen ? current : undefined);
  const controlRef = useRef<HTMLDivElement | null>(null);
  // Opened by the person, a filterable list moves the focus to its filter; opened on mount, it
  // leaves the focus alone.
  const openedByPerson = useRef(false);
  const typeahead = useRef({ text: '', time: 0 });

  const indexOf = useMemo(
    () => new Map(options.map((option, index) => [option.value, index])),
    [options],
  );
  const shown = useMemo(() => {
    if (!filterable || query.trim() === '') return options;
    const matches = filterFn ?? defaultFilter;
    return options.filter((option) => matches(option, query));
  }, [filterFn, filterable, options, query]);
  const grouped = useMemo(() => sections(shown), [shown]);
  // The keys move in the order the list shows, groups included.
  const ordered = useMemo(() => grouped.flatMap((section) => section.options), [grouped]);
  const enabled = useMemo(() => ordered.filter((option) => !option.disabled), [ordered]);
  const chosen = current === undefined ? undefined : options[indexOf.get(current) ?? -1];
  const activeIndex = active === undefined ? undefined : indexOf.get(active);
  const activeId =
    open && activeIndex !== undefined && ordered.some((option) => option.value === active)
      ? optionId(activeIndex)
      : undefined;

  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView?.({ block: 'nearest' });
  }, [activeId]);

  const setControlRef = (element: HTMLDivElement | null) => {
    controlRef.current = element;
    if (typeof ref === 'function') ref(element);
    else if (ref) (ref as { current: HTMLDivElement | null }).current = element;
  };

  const show = (next: boolean, focus?: 'first' | 'last') => {
    if (disabled) return;
    if (next) {
      setQuery('');
      const start =
        focus === 'first'
          ? enabledIn(options)[0]
          : focus === 'last'
            ? enabledIn(options).at(-1)
            : (chosen ?? enabledIn(options)[0]);
      setActive(start?.value);
    }
    setOpen(next);
  };

  const choose = (option: SelectFieldOption | undefined) => {
    if (!option || option.disabled) return;
    if (value === undefined) setOwnValue(option.value);
    onValueChange?.(option.value);
    setOpen(false);
  };

  // The keys also stop on a disabled option, so its tooltip can say why, as a disabled control
  // keeps its focus; Enter does not choose it.
  const move = (key: string) => {
    if (ordered.length === 0) return;
    const position = ordered.findIndex((option) => option.value === active);
    const targets: Record<string, number> = {
      ArrowDown: position < 0 ? 0 : Math.min(ordered.length - 1, position + 1),
      ArrowUp: position < 0 ? 0 : Math.max(0, position - 1),
      Home: 0,
      End: ordered.length - 1,
      PageDown: Math.min(ordered.length - 1, Math.max(position, 0) + 10),
      PageUp: Math.max(0, position - 10),
    };
    setActive(ordered[targets[key] ?? 0]?.value);
  };

  // Typing letters jumps to the next option that starts with them, as a native select does.
  const typeAhead = (character: string) => {
    const now = Date.now();
    const state = typeahead.current;
    state.text = now - state.time > 500 ? character : state.text + character;
    state.time = now;
    const search = fold(state.text);
    const repeated = search.split('').every((letter) => letter === search[0]);
    const prefix = repeated ? search[0] : search;
    const position = enabled.findIndex((option) => option.value === active);
    const rotated = [...enabled.slice(position + 1), ...enabled.slice(0, position + 1)];
    const candidates =
      repeated || position < 0 ? rotated : [...enabled.slice(position), ...rotated];
    const match = candidates.find((option) => fold(option.label).startsWith(prefix ?? ''));
    if (match) setActive(match.value);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const { key } = event;
    if (disabled || event.altKey || event.ctrlKey || event.metaKey) return;
    const printable = key.length === 1 && key !== ' ';
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) {
        event.preventDefault();
        openedByPerson.current = true;
        show(true);
      } else if (key === 'Home' || key === 'End') {
        event.preventDefault();
        openedByPerson.current = true;
        show(true, key === 'Home' ? 'first' : 'last');
      } else if (printable && !filterable) {
        openedByPerson.current = true;
        show(true);
        typeAhead(key);
      }
      return;
    }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'PageDown', 'PageUp'].includes(key)) {
      // In the filter, Home and End move the caret, as in any text input.
      if (filterable && (key === 'Home' || key === 'End')) return;
      event.preventDefault();
      move(key);
    } else if (key === 'Enter' || (key === ' ' && !filterable)) {
      event.preventDefault();
      choose(ordered.find((option) => option.value === active));
    } else if (key === 'Tab') {
      setOpen(false);
    } else if (printable && !filterable) {
      typeAhead(key);
    }
  };

  const describedBy =
    [hint && hintId, error && errorId, disabled && tooltipId].filter(Boolean).join(' ') ||
    undefined;

  const control: ReactElement<{ 'aria-describedby'?: string }> = (
    <div
      ref={setControlRef}
      id={controlId}
      role="combobox"
      tabIndex={0}
      aria-labelledby={labelId}
      aria-describedby={describedBy}
      aria-controls={open ? listboxId : undefined}
      aria-expanded={open}
      aria-haspopup="listbox"
      aria-activedescendant={filterable ? undefined : activeId}
      aria-required={required || undefined}
      aria-invalid={error ? true : undefined}
      aria-disabled={disabled || undefined}
      data-invalid={error ? '' : undefined}
      onKeyDown={onKeyDown}
      className={cn(
        'group flex h-control-md w-full items-center gap-2 rounded-control border border-border-control bg-surface px-3 text-left text-style-body text-fg transition-control',
        'focus-visible:outline-(length:--mk-border-width-focus) focus-visible:outline-offset-(--mk-offset-focus) focus-visible:outline-action focus-visible:outline-solid',
        disabled
          ? 'cursor-not-allowed bg-surface-sunken opacity-(--mk-opacity-disabled)'
          : 'cursor-pointer',
        !disabled && !error && 'hover:border-fg-subtle',
        error && 'border-danger',
      )}
    >
      <span
        lang={chosen?.lang}
        className={cn('min-w-0 flex-1 truncate', !chosen && 'text-fg-subtle')}
      >
        {chosen ? chosen.label : placeholder}
      </span>
      <Icon
        icon={ChevronDown}
        size="md"
        tone="muted"
        className="shrink-0 transition-control group-aria-expanded:rotate-180"
      />
    </div>
  );

  const results = filterable ? labels.results?.(ordered.length) : undefined;

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <Label
        id={labelId}
        disabled={disabled}
        required={required}
        optionalLabel={optionalLabel}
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
          onOpenChange={(next) => {
            openedByPerson.current = next;
            show(next);
          }}
          onOpenAutoFocus={(event) => {
            // The focus stays on the control, or moves to the filter when the person opened it.
            event.preventDefault();
            if (filterable && openedByPerson.current)
              document.getElementById(`${baseId}-filter`)?.focus();
          }}
          trigger={control}
        >
          {filterable && (
            <div className="p-1 pb-2">
              <Input
                id={`${baseId}-filter`}
                type="text"
                role="combobox"
                aria-label={labels.filter ?? ''}
                aria-autocomplete="list"
                aria-controls={listboxId}
                aria-expanded
                aria-activedescendant={activeId}
                autoComplete="off"
                placeholder={labels.filter ?? ''}
                value={query}
                onChange={(event) => {
                  const next = event.currentTarget.value;
                  setQuery(next);
                  const matches = filterFn ?? defaultFilter;
                  const first =
                    next.trim() === ''
                      ? enabledIn(options)[0]
                      : enabledIn(options.filter((option) => matches(option, next)))[0];
                  setActive(first?.value);
                }}
                onKeyDown={onKeyDown}
              />
            </div>
          )}
          {/* A press on the list keeps the focus on the control or the filter. */}
          <div
            role="listbox"
            id={listboxId}
            tabIndex={-1}
            aria-labelledby={labelId}
            aria-busy={loading || undefined}
            className="max-h-72 overflow-y-auto overscroll-contain scrollbar-brand"
            onMouseDown={(event) => event.preventDefault()}
          >
            {grouped.map((section) => {
              const rows = section.options.map((option) => {
                const index = indexOf.get(option.value) ?? 0;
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
                    lang={option.lang}
                    description={option.description}
                    selected={option.value === current}
                    active={option.value === active}
                    onPointerMove={() => {
                      if (!option.disabled && active !== option.value) setActive(option.value);
                    }}
                    onSelect={() => choose(option)}
                  >
                    {option.label}
                  </Option>
                );
              });
              if (section.group === undefined) return rows;
              const groupId = `${baseId}-group-${fold(section.group).replaceAll(/\W+/g, '-')}`;
              return (
                <div key={section.group} role="group" aria-labelledby={groupId}>
                  <Text
                    as="span"
                    id={groupId}
                    role="presentation"
                    variant="eyebrow"
                    tone="muted"
                    className="block px-3 pt-2 pb-1"
                  >
                    {section.group}
                  </Text>
                  {rows}
                </div>
              );
            })}
          </div>
          {loading && (
            <div className="flex items-center justify-center p-2 text-fg-muted">
              <Spinner label={labels.loading} />
            </div>
          )}
          {!loading && ordered.length === 0 && (
            <Text variant="bodySm" tone="muted" className="px-3 py-2">
              {labels.empty}
            </Text>
          )}
          {filterable && (
            <VisuallyHidden role="status" aria-live="polite">
              {query.trim() === '' ? '' : results}
            </VisuallyHidden>
          )}
        </Popover>
      )}
      {hint && (
        <FieldMessage id={hintId} tone="helper">
          {hint}
        </FieldMessage>
      )}
      {error && (
        <FieldMessage id={errorId} tone="error">
          {error}
        </FieldMessage>
      )}
      {name && <input type="hidden" name={name} value={current ?? ''} />}
    </div>
  );
}

function enabledIn(options: SelectFieldOption[]) {
  return options.filter((option) => !option.disabled);
}
