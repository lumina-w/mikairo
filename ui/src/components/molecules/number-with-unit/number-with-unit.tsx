import { ChevronDown } from 'lucide-react';
import {
  type ChangeEvent,
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
  type Ref,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import {
  Input,
  type InputDisabledProps,
  type InputReadOnlyProps,
  type InputSize,
} from '@/components/atoms/input/input';
import { Label } from '@/components/atoms/label/label';
import { Option } from '@/components/atoms/option/option';
import { Popover } from '@/components/atoms/popover/popover';
import { FieldMessage } from '@/components/molecules/field-message/field-message';
import { cn } from '@/lib/cn';

/** Why a value fails, in the order it is checked. */
export type NumberWithUnitValidity =
  'valueMissing' | 'badInput' | 'rangeUnderflow' | 'rangeOverflow';

/** One unit the person can pick, such as millilitres or litres. */
export interface NumberWithUnitOption {
  /** A second line in the menu, such as "1000 ml", passed by the product in its language. */
  description?: string;
  /** The short unit shown in the segment and the menu, such as `ml`, in the product's language. */
  label: string;
  /** The value reported by `onUnitChange` and sent with the form, such as `ml`. */
  value: string;
}

/** A fixed unit is plain text in the segment; a list of units turns the segment into a menu. */
export type NumberWithUnitUnitProps =
  | {
      /** The unit chosen first when the field manages it; the first unit by default. */
      defaultUnit?: never;
      /** Runs with the value of the unit the person picks. */
      onUnitChange?: never;
      /** The fixed unit shown in the segment, such as `min`. Pass it or `units`, not both. */
      unit: string;
      /** Names the unit menu and its button, such as "Unit". Required with `units`. */
      unitLabel?: never;
      /** The name the chosen unit is sent with in a form, in a hidden input. */
      unitName?: never;
      /** The units the person can pick from a menu. Pass it or `unit`, not both. */
      units?: never;
      /** The chosen unit when the product owns it; pair it with `onUnitChange`. */
      unitValue?: never;
    }
  | {
      /** The unit chosen first when the field manages it; the first unit by default. */
      defaultUnit?: string;
      /** Runs with the value of the unit the person picks. */
      onUnitChange?: (unit: string) => void;
      /** The fixed unit shown in the segment, such as `min`. Pass it or `units`, not both. */
      unit?: never;
      /** Names the unit menu and its button, such as "Unit". Required with `units`. */
      unitLabel: string;
      /** The name the chosen unit is sent with in a form, in a hidden input. */
      unitName?: string;
      /** The units the person can pick from a menu. Pass it or `unit`, not both. */
      units: NumberWithUnitOption[];
      /** The chosen unit when the product owns it; pair it with `onUnitChange`. */
      unitValue?: string;
    };

export type NumberWithUnitProps = NumberWithUnitUnitProps &
  InputDisabledProps &
  InputReadOnlyProps & {
    /** Extra classes for the wrapper, such as its width in a grid. */
    className?: string;
    /**
     * The digits after the decimal separator it takes: 0 (the default) for whole numbers with the
     * numeric keyboard, more for decimals with the decimal keyboard. Extra digits are rounded
     * when the person leaves the field.
     */
    decimals?: number;
    /** The starting value when the field manages its own value. */
    defaultValue?: number;
    /** An error from outside the field, such as the server's; it wins over the checks. */
    error?: string;
    /** The message for each way the value can fail, translated by the product. */
    errorMessages: Record<NumberWithUnitValidity, string>;
    /** What the person needs before typing, in one sentence; always shown until an error. */
    helper: string;
    /** The input's id; generated when left out. */
    id?: string;
    /** The visible label, passed by the product in its language. */
    label: string;
    /** The BCP 47 locale that writes the value and its decimal separator, such as `es-CO`. */
    locale?: string;
    /** The highest value; a higher one fails with `rangeOverflow`. */
    max?: number;
    /** The lowest value; a lower one fails with `rangeUnderflow`. */
    min?: number;
    /** The name the value is sent with in a form, as a plain number in a hidden input. */
    name?: string;
    /** Runs when the field loses focus, after it checks its value. */
    onBlur?: (event: FocusEvent<HTMLInputElement>) => void;
    /**
     * Runs on every change with the number typed, or `null` while the field is empty or holds
     * something that is not a number.
     */
    onValueChange?: (value: number | null) => void;
    /** An example of the expected value, never a replacement for the label. */
    placeholder: string;
    /** The input element, such as the one a form library focuses on an error. */
    ref?: Ref<HTMLInputElement>;
    /** Marks the label with a red asterisk and makes an empty value fail. */
    required?: boolean;
    /** The control height: `control-md` (44 px) or `control-lg` (48 px). */
    size?: InputSize;
    /** The value when the product owns it, `null` for empty; pair it with `onValueChange`. */
    value?: number | null;
  };

/** Reads a typed value; a comma or a point is the decimal separator, whatever the locale. */
function parse(text: string) {
  const plain = text.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(plain)) return undefined;
  const value = Number(plain);
  return Number.isFinite(value) ? value : undefined;
}

function format(value: number | null | undefined, decimals: number, locale?: string) {
  if (value === null || value === undefined) return '';
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: decimals,
    useGrouping: false,
  }).format(value);
}

function round(value: number, decimals: number) {
  const factor = 10 ** decimals;
  // 1.255 is stored as 1.25499..., so a nudge of one epsilon rounds it up as written.
  return Math.round(value * factor * (1 + Number.EPSILON)) / factor;
}

interface Check {
  min?: number;
  max?: number;
  decimals: number;
  required: boolean;
}

function failure(text: string, { decimals, max, min, required }: Check) {
  if (text.trim() === '') return required ? 'valueMissing' : undefined;
  const value = parse(text);
  if (value === undefined) return 'badInput';
  if (decimals === 0 && !Number.isInteger(value)) return 'badInput';
  const rounded = round(value, decimals);
  if (min !== undefined && rounded < min) return 'rangeUnderflow';
  if (max !== undefined && rounded > max) return 'rangeOverflow';
  return undefined;
}

/**
 * A label, a number Input with a unit segment at its end, and its FieldMessage. The value is
 * written with the locale's decimal separator and checked when the person leaves the field or
 * submits the form, then on every change. With `units` the segment opens a menu of units.
 */
export function NumberWithUnit({
  className,
  decimals = 0,
  defaultUnit,
  defaultValue,
  disabled = false,
  disabledReason,
  error,
  errorMessages,
  helper,
  id,
  label,
  locale,
  max,
  min,
  name,
  onBlur,
  onUnitChange,
  onValueChange,
  placeholder,
  readOnly = false,
  readOnlyReason,
  ref,
  required = false,
  size = 'md',
  unit,
  unitLabel,
  unitName,
  unitValue,
  units,
  value,
}: NumberWithUnitProps) {
  const baseId = useId();
  const controlId = id ?? `${baseId}-control`;
  const labelId = `${baseId}-label`;
  const unitId = `${baseId}-unit`;
  const menuLabelId = `${baseId}-menu-label`;
  const messageId = `${controlId}-message`;
  const optionId = (index: number) => `${baseId}-unit-${index}`;

  const [text, setText] = useState(() => format(value ?? defaultValue, decimals, locale));
  const [shownValue, setShownValue] = useState(value);
  // A value set from outside replaces the text, unless the text already says that number.
  if (value !== shownValue) {
    setShownValue(value);
    const typed = parse(text);
    if ((value ?? undefined) !== (typed === undefined ? undefined : round(typed, decimals)))
      setText(format(value, decimals, locale));
  }
  const [touched, setTouched] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const check: Check = { decimals, max, min, required };
  const reason = failure(text, check);
  const message = error ?? (touched && reason ? errorMessages[reason] : undefined);
  const typed = parse(text);
  const current = typed === undefined ? null : typed;

  // The form's own validation sees the same failure, so a submit stops and fires `invalid`.
  useEffect(() => {
    inputRef.current?.setCustomValidity(reason ? errorMessages[reason] : '');
  }, [reason, errorMessages]);

  const setInputRef = (element: HTMLInputElement | null) => {
    inputRef.current = element;
    if (typeof ref === 'function') ref(element);
    else if (ref) (ref as { current: HTMLInputElement | null }).current = element;
  };

  const [ownUnit, setOwnUnit] = useState(defaultUnit ?? units?.[0]?.value);
  const chosenUnit = unitValue ?? ownUnit;
  const chosen = units?.find((option) => option.value === chosenUnit) ?? units?.[0];
  const [menuOpen, setMenuOpen] = useState(false);
  const [active, setActive] = useState<string>();
  const picker =
    units !== undefined && unitLabel !== undefined && !disabled && !readOnly
      ? { units, unitLabel }
      : undefined;

  const pickUnit = (next: string) => {
    if (unitValue === undefined) setOwnUnit(next);
    if (next !== chosen?.value) onUnitChange?.(next);
    setMenuOpen(false);
  };

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!units || units.length === 0) return;
    const position = units.findIndex((option) => option.value === active);
    const targets: Record<string, number> = {
      ArrowDown: Math.min(units.length - 1, position + 1),
      ArrowUp: Math.max(0, position - 1),
      Home: 0,
      End: units.length - 1,
    };
    if (event.key in targets) {
      event.preventDefault();
      setActive(units[targets[event.key] ?? 0]?.value);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (active !== undefined) pickUnit(active);
    }
  };

  const activeIndex = units?.findIndex((option) => option.value === active) ?? -1;
  const segment = 'flex items-center gap-1 self-stretch border-s border-border-control px-3';
  const unitText = (
    // Inside the unit button the text takes the button's colour, so it turns `fg` on hover.
    <span id={unitId} className={cn('text-style-body-sm', !picker && 'text-fg-muted')}>
      {chosen?.label ?? unit}
    </span>
  );

  const trailing = picker ? (
    <Popover
      label={picker.unitLabel}
      anchorRef={boxRef}
      matchAnchorWidth
      open={menuOpen}
      onOpenChange={(open) => {
        if (open) setActive(chosen?.value);
        setMenuOpen(open);
      }}
      className="w-(--radix-popover-trigger-width) p-1"
      trigger={
        <button
          type="button"
          aria-labelledby={`${menuLabelId} ${unitId}`}
          className={cn(
            segment,
            'cursor-pointer rounded-e-control bg-surface-sunken text-fg-muted transition-control hover:text-fg',
            'focus-visible:outline-(length:--mk-border-width-focus) focus-visible:outline-offset-(--mk-offset-focus) focus-visible:outline-action focus-visible:outline-solid',
          )}
        >
          <span id={menuLabelId} hidden>
            {picker.unitLabel}
          </span>
          {unitText}
          <Icon icon={ChevronDown} size="sm" />
        </button>
      }
    >
      <div
        role="listbox"
        tabIndex={0}
        aria-label={picker.unitLabel}
        aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
        onKeyDown={onMenuKeyDown}
        className="flex flex-col"
      >
        {picker.units.map((option, index) => (
          <Option
            key={option.value}
            id={optionId(index)}
            value={option.value}
            size="sm"
            description={option.description}
            active={option.value === active}
            selected={option.value === chosen?.value}
            onSelect={pickUnit}
          >
            {option.label}
          </Option>
        ))}
      </div>
    </Popover>
  ) : (
    <span className={cn(segment, 'rounded-e-control bg-surface-sunken')}>{unitText}</span>
  );

  const disabledProps: InputDisabledProps = disabled
    ? { disabled: true, disabledReason: disabledReason as string }
    : {};
  const readOnlyProps: InputReadOnlyProps = readOnly
    ? { readOnly: true, readOnlyReason: readOnlyReason as string }
    : {};

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <Label id={labelId} htmlFor={controlId} disabled={disabled} required={required}>
        {label}
      </Label>
      <div ref={boxRef} className="flex w-full">
        <Input
          {...disabledProps}
          {...readOnlyProps}
          ref={setInputRef}
          id={controlId}
          aria-labelledby={`${labelId} ${unitId}`}
          aria-describedby={messageId}
          aria-required={required || undefined}
          required={required}
          type="text"
          inputMode={decimals > 0 ? 'decimal' : 'numeric'}
          autoComplete="off"
          placeholder={placeholder}
          size={size}
          invalid={Boolean(message)}
          value={text}
          className="items-stretch"
          trailing={trailing}
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            const next = event.currentTarget.value;
            setText(next);
            const parsed = parse(next);
            onValueChange?.(parsed === undefined ? null : parsed);
          }}
          onBlur={(event: FocusEvent<HTMLInputElement>) => {
            setTouched(true);
            if (typed !== undefined && failure(text, check) !== 'badInput') {
              const rounded = round(typed, decimals);
              setText(format(rounded, decimals, locale));
              if (rounded !== typed) onValueChange?.(rounded);
            }
            onBlur?.(event);
          }}
          // Submitting the form fires `invalid`; the field shows its own message, not the browser's bubble.
          onInvalid={(event: FormEvent<HTMLInputElement>) => {
            event.preventDefault();
            setTouched(true);
          }}
        />
      </div>
      <FieldMessage
        key={message ? 'error' : 'helper'}
        id={messageId}
        tone={message ? 'error' : 'helper'}
      >
        {message ?? helper}
      </FieldMessage>
      {name && (
        <input
          type="hidden"
          name={name}
          value={current === null ? '' : String(round(current, decimals))}
        />
      )}
      {unitName && chosen && <input type="hidden" name={unitName} value={chosen.value} />}
    </div>
  );
}
