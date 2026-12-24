import { Minus, Plus } from 'lucide-react';
import {
  type ChangeEvent,
  type FocusEvent,
  type KeyboardEvent,
  type Ref,
  useId,
  useState,
} from 'react';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { cn } from '@/lib/cn';

export type StepperSize = 'md' | 'lg';

/** Every text of the Stepper, passed by the product in its language. */
export interface StepperLabels {
  /** Names the minus button with the step it takes, such as "Subtract 250 ml". */
  decrease: string;
  /** Names the plus button with the step it adds, such as "Add 250 ml". */
  increase: string;
  /**
   * Why the plus button does nothing at `max`, shown in a Tooltip on hover and focus, such as
   * "2 L is the most you can log". Only shown when `max` is set.
   */
  maximumReached: string;
  /**
   * Why the minus button does nothing at `min`, shown in a Tooltip on hover and focus, such as
   * "It cannot go below 0".
   */
  minimumReached: string;
}

/**
 * The spin button always has an accessible name: `aria-label`, `aria-labelledby`, or an `id` that
 * a visible Label points at with `htmlFor`.
 */
export type StepperNameProps =
  | {
      /** The accessible name when there is no visible label, such as the habit's title. */
      'aria-label': string;
      /** The id of the visible element that names the value. */
      'aria-labelledby'?: string;
      /** The id of the value, which a visible Label points at with `htmlFor`. */
      id?: string;
    }
  | {
      /** The accessible name when there is no visible label, such as the habit's title. */
      'aria-label'?: string;
      /** The id of the visible element that names the value. */
      'aria-labelledby': string;
      /** The id of the value, which a visible Label points at with `htmlFor`. */
      id?: string;
    }
  | {
      /** The accessible name when there is no visible label, such as the habit's title. */
      'aria-label'?: string;
      /** The id of the visible element that names the value. */
      'aria-labelledby'?: string;
      /** The id of the value, which a visible Label points at with `htmlFor`. */
      id: string;
    };

/** A disabled Stepper stays focusable, so its buttons can say why in a Tooltip. */
export type StepperDisabledProps =
  | {
      /** Keeps the Stepper focusable but inert; it then needs `disabledReason`. */
      disabled?: false;
      /** Why the value cannot change now, shown on both buttons and read with the value. */
      disabledReason?: never;
    }
  | {
      /** Keeps the Stepper focusable but inert; it then needs `disabledReason`. */
      disabled: true;
      /** Why the value cannot change now, shown on both buttons and read with the value. */
      disabledReason: string;
    };

export type StepperProps = StepperNameProps &
  StepperDisabledProps & {
    /** Extra classes for the group, such as `w-full` in a grid cell; never to restyle it. */
    className?: string;
    /**
     * The digits after the decimal separator the value keeps; the digits of `step` by default, so
     * a step of 0.25 keeps 2.
     */
    decimals?: number;
    /** The starting value when the Stepper manages its own value; `min` by default. */
    defaultValue?: number;
    /** The texts of the buttons and their reasons, passed by the product in its language. */
    labels: StepperLabels;
    /** The BCP 47 locale that formats the value and its decimal separator, such as `es-CO`. */
    locale?: string;
    /** The highest value; the plus button and the up keys stop there. No limit by default. */
    max?: number;
    /** The lowest value; the minus button and the down keys stop there. */
    min?: number;
    /** The name the value is sent with in a form, as a plain number in a hidden input. */
    name?: string;
    /** Runs with each new value, from a button, a key or a typed value once it is committed. */
    onValueChange?: (value: number) => void;
    /** The value element, the spin button, such as the one a form library focuses on an error. */
    ref?: Ref<HTMLInputElement>;
    /** The group height: `control-md` (44 px) or `control-lg` (48 px). */
    size?: StepperSize;
    /** How much one press or one arrow key adds or subtracts. */
    step?: number;
    /**
     * A short unit shown after the value, passed by the product in its language, such as `ml` or
     * `min`. It is read with the value.
     */
    unit?: string;
    /** The value when the product owns it; pair it with `onValueChange`. */
    value?: number;
    /**
     * The value as a screen reader says it, such as "1,5 litres"; the formatted value followed by
     * `unit` by default.
     */
    valueText?: (formatted: string, value: number) => string;
  };

const sizeClasses: Record<StepperSize, string> = {
  md: 'h-control-md',
  lg: 'h-control-lg',
};

/** The digits after the decimal point of a number, so 0.25 has 2. */
function digitsOf(step: number) {
  const [, fraction = ''] = String(step).split('.');
  return fraction.length;
}

/** Rounds to the kept digits, so steps of 0.1 never drift into 0.30000000000000004. */
function round(value: number, decimals: number) {
  const factor = 10 ** decimals;
  // 1.255 is stored as 1.25499..., so a nudge of one epsilon rounds it up as written.
  return Math.round(value * factor * (1 + Number.EPSILON)) / factor;
}

/**
 * Reads a typed value. The field never shows grouping, so either a comma or a point is taken as
 * the decimal separator, whatever the locale writes; anything else is not a number.
 */
function parseNumber(text: string) {
  const plain = text.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(plain)) return undefined;
  const value = Number(plain);
  return Number.isFinite(value) ? value : undefined;
}

/** The value in the locale's digits and decimal separator, without grouping. */
function formatNumber(value: number, decimals: number, locale?: string) {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: decimals,
    useGrouping: false,
  }).format(value);
}

/**
 * A minus button, the value and a plus button in one bordered group. The value is an ARIA spin
 * button: the arrow keys step it, Page Up and Page Down take ten steps, Home and End jump to `min`
 * and `max`, and a typed value is committed on Enter or when the focus leaves. The buttons stop
 * at the limits and say why in a Tooltip; a change from a button is announced politely.
 */
export function Stepper({
  'aria-label': ariaLabel,
  'aria-labelledby': labelledBy,
  className,
  decimals,
  defaultValue,
  disabled = false,
  disabledReason,
  id,
  labels,
  locale,
  max,
  min = 0,
  name,
  onValueChange,
  ref,
  size = 'md',
  step = 1,
  unit,
  value,
  valueText,
}: StepperProps) {
  const baseId = useId();
  const valueId = id ?? `${baseId}-value`;
  const reasonId = `${baseId}-reason`;
  const places = decimals ?? digitsOf(step);
  const clamp = (next: number) =>
    round(Math.min(max ?? Number.POSITIVE_INFINITY, Math.max(min, next)), places);

  const [ownValue, setOwnValue] = useState(() => clamp(defaultValue ?? min));
  const current = value ?? ownValue;
  const [draft, setDraft] = useState<string>();
  const [announcement, setAnnouncement] = useState('');

  const formatted = formatNumber(current, places, locale);
  const spoken = (next: number) => {
    const text = formatNumber(next, places, locale);
    return valueText ? valueText(text, next) : [text, unit].filter(Boolean).join(' ');
  };
  const atMin = current <= min;
  const atMax = max !== undefined && current >= max;

  const commit = (next: number) => {
    const bounded = clamp(next);
    if (value === undefined) setOwnValue(bounded);
    if (bounded !== current) onValueChange?.(bounded);
    return bounded;
  };

  const press = (direction: 1 | -1) => {
    if (disabled) return;
    const next = commit(current + direction * step);
    setDraft(undefined);
    setAnnouncement(spoken(next));
  };

  const commitDraft = () => {
    if (draft === undefined) return;
    const typed = parseNumber(draft);
    if (typed !== undefined) commit(typed);
    setDraft(undefined);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    const base = (draft === undefined ? undefined : parseNumber(draft)) ?? current;
    const targets: Record<string, number | undefined> = {
      ArrowUp: base + step,
      ArrowDown: base - step,
      PageUp: base + step * 10,
      PageDown: base - step * 10,
      Home: min,
      End: max,
    };
    if (event.key in targets) {
      const target = targets[event.key];
      event.preventDefault();
      if (target === undefined) return;
      commit(target);
      setDraft(undefined);
      // The spin button announces its own new value; the live region is for the buttons.
      setAnnouncement('');
      return;
    }
    if (event.key === 'Enter') commitDraft();
    if (event.key === 'Escape' && draft !== undefined) {
      event.preventDefault();
      setDraft(undefined);
    }
  };

  const reasonFor = (limit: boolean, reason: string) =>
    disabled
      ? { disabled: true as const, disabledReason: disabledReason as string }
      : limit
        ? { disabled: true as const, disabledReason: reason }
        : {};

  const hoverFill =
    'relative isolate before:absolute before:inset-1 before:-z-10 before:rounded-sm before:transition-control not-data-inactive:hover:before:bg-surface-sunken';

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      aria-labelledby={labelledBy}
      aria-disabled={disabled || undefined}
      className={cn(
        'inline-flex items-center rounded-control border border-border-control bg-surface transition-control',
        'has-[input:focus-visible]:outline-(length:--mk-border-width-focus) has-[input:focus-visible]:outline-offset-(--mk-offset-focus) has-[input:focus-visible]:outline-action has-[input:focus-visible]:outline-solid',
        disabled ? 'bg-surface-sunken' : 'hover:border-fg-subtle',
        sizeClasses[size],
        className,
      )}
    >
      {/* The field variant has no fill of its own, so the 44 px button never covers the border; the
          hover fill is drawn 4 px inside it instead. */}
      <IconButton
        variant="field"
        icon={Minus}
        className={hoverFill}
        aria-label={labels.decrease}
        onClick={() => press(-1)}
        {...reasonFor(atMin, labels.minimumReached)}
      />
      <div
        className={cn(
          'flex h-full min-w-16 flex-1 items-center justify-center gap-1 px-1',
          disabled && 'opacity-(--mk-opacity-disabled)',
        )}
      >
        <input
          ref={ref}
          id={valueId}
          type="text"
          role="spinbutton"
          inputMode={places > 0 ? 'decimal' : 'numeric'}
          autoComplete="off"
          aria-label={ariaLabel}
          aria-labelledby={labelledBy}
          aria-valuenow={current}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuetext={spoken(current)}
          aria-disabled={disabled || undefined}
          aria-describedby={disabled ? reasonId : undefined}
          readOnly={disabled}
          value={draft ?? formatted}
          size={Math.max((draft ?? formatted).length, 1)}
          onChange={(event: ChangeEvent<HTMLInputElement>) => setDraft(event.currentTarget.value)}
          onBlur={(event: FocusEvent<HTMLInputElement>) => {
            if (event.currentTarget.readOnly) return;
            commitDraft();
          }}
          onKeyDown={onKeyDown}
          className={cn(
            'h-full min-w-0 bg-transparent text-center text-style-control font-(weight:--mk-font-weight-semibold) text-fg tabular-nums field-sizing-content focus-visible:outline-none',
            disabled && 'cursor-not-allowed',
          )}
        />
        {unit && (
          <span aria-hidden="true" className="text-style-body-sm text-fg-muted">
            {unit}
          </span>
        )}
      </div>
      <IconButton
        variant="field"
        icon={Plus}
        aria-label={labels.increase}
        onClick={() => press(1)}
        className={cn(hoverFill, 'text-action-text not-data-inactive:hover:text-action-hover')}
        {...reasonFor(atMax, labels.maximumReached)}
      />
      {disabled && <VisuallyHidden id={reasonId}>{disabledReason}</VisuallyHidden>}
      <VisuallyHidden aria-live="polite">{announcement}</VisuallyHidden>
      {name && <input type="hidden" name={name} value={current} />}
    </div>
  );
}
