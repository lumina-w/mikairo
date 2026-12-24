import { Check, X } from 'lucide-react';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Input, type InputDisabledProps } from '@/components/atoms/input/input';
import { Text } from '@/components/atoms/text/text';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { FieldMessage } from '@/components/molecules/field-message/field-message';
import { cn } from '@/lib/cn';

export type InlineTextFieldMode = 'add' | 'rename';

/**
 * `add` empties the field after each submit and keeps the focus, to add several in a row. `rename`
 * takes the focus and selects its text on mount, to edit a title in place, and shows a save and a
 * cancel button after the field, so a touch screen, which has no Escape key, can end the edit too.
 */
export type InlineTextFieldModeProps =
  | {
      /** Names the cancel button of `rename`, such as "Cancel"; only `rename` takes it. */
      cancelLabel?: never;
      /**
       * `add` (default) types a new title and empties after Enter; `rename` focuses and selects the
       * current title and shows the save and cancel buttons.
       */
      mode?: 'add';
      /** Names the save button of `rename`, such as "Save"; only `rename` takes it. */
      saveLabel?: never;
    }
  | {
      cancelLabel: string;
      mode: 'rename';
      saveLabel: string;
    };

export type InlineTextFieldProps = InputDisabledProps &
  InlineTextFieldModeProps & {
    /** Extra classes for layout, such as width or margin; never to restyle the component. */
    className?: string;
    /**
     * The accessible text of the counter, such as "15 of 120 characters", from the length and
     * `maxLength`; translated by the product.
     */
    counterLabel: (length: number, maxLength: number) => string;
    /** The text the field starts with when it is uncontrolled, such as the current title to rename. */
    defaultValue?: string;
    /**
     * A message from the product that blocks the text, such as the backlog limit; shown as an error
     * under the field and announced.
     */
    error?: string;
    /** A short visible hint under the field, such as "Enter adds it, Esc cancels". */
    helper?: string;
    /** Names the field for assistive technology, such as "New item" or "Rename Buy running shoes". */
    label: string;
    /** The BCP 47 locale that formats the counter's numbers, such as `es-CO`; the browser's by default. */
    locale?: string;
    /** The most characters it takes, such as 120 for an item or 80 for a stage; the counter shows it. */
    maxLength: number;
    /** The fewest characters it takes once trimmed; 1 by default, so a blank text never submits. */
    minLength?: number;
    /**
     * Runs on Escape, and on the cancel button of `rename`: `add` empties the field first. The
     * product leaves the edit mode on it, such as showing the title again after a rename.
     */
    onCancel?: () => void;
    /**
     * Runs on Enter, and on the save button of `rename`, with the trimmed text, once its length is
     * between `minLength` and `maxLength`.
     */
    onSubmit: (value: string) => void;
    /** Runs on every change of the text; pair it with `value` to own the text. */
    onValueChange?: (value: string) => void;
    /** An example of the text in `fg-subtle`, such as "Add an item"; never a replacement for `label`. */
    placeholder: string;
    /** Shown as an error when Enter is pressed with a text shorter than `minLength`. */
    tooShortMessage: string;
    /** The text, when the product owns it. */
    value?: string;
  };

/**
 * One line of text that submits with Enter and cancels with Escape, for adding several items in a
 * row or renaming one in place; renaming also shows a save and a cancel button. It counts the characters against `maxLength`, refuses a text
 * shorter than `minLength` once trimmed with `tooShortMessage`, and shows the product's `error`.
 */
export function InlineTextField(props: InlineTextFieldProps) {
  const {
    className,
    counterLabel,
    defaultValue,
    disabled = false,
    disabledReason,
    error,
    helper,
    label,
    locale,
    maxLength,
    minLength = 1,
    mode = 'add',
    onCancel,
    onSubmit,
    onValueChange,
    placeholder,
    tooShortMessage,
    value,
  } = props;
  const baseId = useId();
  const messageId = `${baseId}-message`;
  const counterId = `${baseId}-counter`;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [ownValue, setOwnValue] = useState(defaultValue ?? '');
  const [tooShort, setTooShort] = useState(false);
  const text = value ?? ownValue;
  const message = error ?? (tooShort ? tooShortMessage : undefined);
  const shown = message ?? helper;
  const number = new Intl.NumberFormat(locale);

  useEffect(() => {
    // Rename replaces a title the person chose to edit, so the field takes the focus at once; it
    // sits where that title was, so the page does not scroll to it.
    if (mode !== 'rename') return;
    inputRef.current?.focus({ preventScroll: true });
    inputRef.current?.select();
  }, [mode]);

  const change = (next: string) => {
    if (value === undefined) setOwnValue(next);
    setTooShort(false);
    onValueChange?.(next);
  };

  const submit = () => {
    if (disabled) return;
    const trimmed = text.trim();
    if (trimmed.length < minLength) {
      setTooShort(true);
      return;
    }
    onSubmit(trimmed);
    if (mode === 'add') change('');
  };

  const cancel = () => {
    if (mode === 'add') change('');
    setTooShort(false);
    onCancel?.();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      submit();
      return;
    }
    if (event.key === 'Escape') {
      // The field handles Escape, so a sheet or a dialog around it stays open.
      event.preventDefault();
      event.stopPropagation();
      cancel();
    }
  };

  const disabledProps: InputDisabledProps = disabled
    ? { disabled: true, disabledReason: disabledReason as string }
    : {};

  const input = (
    <Input
      {...disabledProps}
      ref={inputRef}
      aria-label={label}
      aria-describedby={[shown && messageId, counterId].filter(Boolean).join(' ')}
      invalid={Boolean(message)}
      placeholder={placeholder}
      maxLength={maxLength}
      enterKeyHint={mode === 'add' ? 'enter' : 'done'}
      autoComplete="off"
      value={text}
      onChange={(event) => change(event.currentTarget.value)}
      onKeyDown={onKeyDown}
    />
  );

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      {props.mode === 'rename' ? (
        <div className="flex items-center gap-1">
          <div className="min-w-0 flex-1">{input}</div>
          <IconButton
            {...disabledProps}
            icon={Check}
            aria-label={props.saveLabel}
            onClick={submit}
          />
          <IconButton {...disabledProps} icon={X} aria-label={props.cancelLabel} onClick={cancel} />
        </div>
      ) : (
        input
      )}
      <div className="flex items-start gap-2">
        {shown && (
          <FieldMessage
            key={message ? 'error' : 'helper'}
            id={messageId}
            tone={message ? 'error' : 'helper'}
          >
            {shown}
          </FieldMessage>
        )}
        <Text
          as="span"
          id={counterId}
          variant="caption"
          tone="muted"
          className="ms-auto shrink-0 tabular-nums"
        >
          <span aria-hidden="true">
            {number.format(text.length)}/{number.format(maxLength)}
          </span>
          <VisuallyHidden>{counterLabel(text.length, maxLength)}</VisuallyHidden>
        </Text>
      </div>
    </div>
  );
}
