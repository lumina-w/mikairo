import { Search, X } from 'lucide-react';
import { type KeyboardEvent, useId, useRef, useState } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Input, type InputDisabledProps, type InputSize } from '@/components/atoms/input/input';
import { Label } from '@/components/atoms/label/label';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type SearchFieldSize = InputSize;

export type SearchFieldProps = InputDisabledProps & {
  /** The browser's autofill hint; `off` by default, so past searches do not cover the results. */
  autoComplete?: string;
  /** Extra classes for the wrapper, such as its width in a toolbar. */
  className?: string;
  /** Names the clear button, an X with no visible text, such as "Clear search". */
  clearLabel: string;
  /** The starting text when the field manages its own value. */
  defaultValue?: string;
  /** The control's id; generated when left out. */
  id?: string;
  /** The label above the field, which names it, such as "Search habits", passed by the product. */
  label: string;
  /** Hides the label on screen and keeps it as the name of the field, such as beside the tabs of its list. */
  labelHidden?: boolean;
  /** The field's name in the form data. */
  name?: string;
  /**
   * Called with the text on every keystroke, on clear and on Escape. The field never waits: the
   * product debounces the search itself.
   */
  onValueChange?: (value: string) => void;
  /** An example of what to search, such as "Reading", never a replacement for the label. */
  placeholder: string;
  /**
   * The outcome of the search in words, such as "12 habits found", formatted by the product with
   * its locale. Shown under the field and announced politely each time it changes.
   */
  resultsLabel?: string;
  /** The control height: `control-md` (44 px) or `control-lg` (48 px). */
  size?: SearchFieldSize;
  /** The text when the product owns it; pair it with `onValueChange`. */
  value?: string;
};

/**
 * A labelled text field for searching a list: a leading search icon, a clear button once there is
 * text, and an optional line with the result count in a polite live region. It reports every
 * change at once; the product debounces the request.
 */
export function SearchField({
  autoComplete = 'off',
  className,
  clearLabel,
  defaultValue = '',
  disabled = false,
  disabledReason,
  id,
  label,
  labelHidden = false,
  name,
  onValueChange,
  placeholder,
  resultsLabel,
  size = 'md',
  value,
}: SearchFieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const resultsId = `${controlId}-results`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [ownValue, setOwnValue] = useState(defaultValue);
  const text = value ?? ownValue;

  const change = (next: string) => {
    setOwnValue(next);
    onValueChange?.(next);
  };
  const clear = () => {
    change('');
    inputRef.current?.focus();
  };

  const disabledProps: InputDisabledProps = disabled
    ? { disabled: true, disabledReason: disabledReason as string }
    : {};

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <Label
        htmlFor={controlId}
        disabled={disabled}
        // Out of the flow, so it leaves no gap above the field.
        className={labelHidden ? 'sr-only' : undefined}
      >
        {label}
      </Label>
      <div className="relative flex w-full">
        <Input
          {...disabledProps}
          ref={inputRef}
          id={controlId}
          name={name}
          autoComplete={autoComplete}
          enterKeyHint="search"
          placeholder={placeholder}
          size={size}
          type="search"
          value={text}
          aria-describedby={resultsLabel ? resultsId : undefined}
          // The text starts after the leading icon, and the browser's own clear button gives way
          // to the product's.
          className="[&_input]:ps-10 [&_input::-webkit-search-cancel-button]:appearance-none"
          onChange={(event) => change(event.currentTarget.value)}
          onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
            if (event.key === 'Escape' && text !== '' && !disabled) {
              event.preventDefault();
              change('');
            }
          }}
          trailing={
            text !== '' && !disabled ? (
              <IconButton variant="field" icon={X} aria-label={clearLabel} onClick={clear} />
            ) : undefined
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
      </div>
      <Text
        as="p"
        id={resultsId}
        role="status"
        variant="caption"
        tone="muted"
        className="empty:sr-only"
      >
        {resultsLabel}
      </Text>
    </div>
  );
}
