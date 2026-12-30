import { Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  Button,
  type ButtonDisabledProps,
  type ButtonLoadingProps,
} from '@/components/atoms/button/button';
import { ChipGroup } from '@/components/molecules/chip-group/chip-group';
import { FormField, type FormFieldValidity } from '@/components/molecules/form-field/form-field';
import { cn } from '@/lib/cn';

/** The most characters a label name takes, as the API checks it. */
export const LABEL_NAME_MAX_LENGTH = 30;

/** One of the person's labels, as `GET /labels` lists it. */
export interface LabelPickerOption {
  /** The label's id, the value the picker reports. */
  id: string;
  /** The label's name in the person's language. */
  name: string;
}

/** The texts of the name field that creates a label, passed by the product in its language. */
export interface LabelPickerNameField {
  /** The accessible text of the counter, such as "12 of 30 characters". */
  counterLabel: (length: number, maxLength: number) => string;
  /** The message for each way the name can fail; `valueMissing` shows when Add finds it empty. */
  errorMessages: Partial<Record<FormFieldValidity, string>> & { valueMissing: string };
  /** What the name takes, such as "Letters and spaces". */
  helper: string;
  /** The visible label of the field, such as "Label name". */
  label: string;
  /** An example name, such as "Mornings". */
  placeholder: string;
}

/** At the limit of labels the New label button stays focusable, blocked, and says why. */
export type LabelPickerCreateProps =
  | { createDisabled?: false; createDisabledReason?: never }
  | {
      /** Blocks the New label button, such as at 50 labels. It then needs `createDisabledReason`. */
      createDisabled: true;
      /** Why no label can be created, shown in the button's tooltip, such as "You have 50 labels". */
      createDisabledReason: string;
    };

export type LabelPickerProps = LabelPickerCreateProps & {
  /** The label of the button that creates the typed label, such as "Add". */
  addLabel: string;
  /**
   * Shows the Add button loading while the product creates the label; it also loads on its own
   * while the promise `onCreate` returns is pending.
   */
  adding?: boolean;
  /** What runs while the label is created, shown in the Add button's tooltip, such as "Adding". */
  addingReason: string;
  /** The label of the button that closes the name field without creating, such as "Cancel". */
  cancelLabel: string;
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /**
   * An error from the server under the name field, such as "You already have that label"; passed
   * by the product after `onCreate` fails.
   */
  createError?: string;
  /** The label of the button that opens the name field, such as "New label". */
  createLabel: string;
  /** Opens the name field on the first render, such as when a draft of the form is resumed. */
  defaultCreateOpen?: boolean;
  /** The name in the field on the first render, such as from a resumed draft. */
  defaultName?: string;
  /** The label chosen first when the picker is uncontrolled; none without it. */
  defaultValue?: string | null;
  /**
   * The label that already has the typed name, from the `existing_id` of `label_name_taken`, and
   * the text of the button that chooses it, such as "Use Mornings".
   */
  existing?: { actionLabel: string; id: string };
  /** What the chips choose, such as "Label"; shown above them and naming the group. */
  label: string;
  /** Hides the label on screen and keeps it as the name of the group, when a heading already says it. */
  labelHidden?: boolean;
  /** The person's labels, in the order they show. */
  labels: readonly LabelPickerOption[];
  /** The texts of the name field. */
  nameField: LabelPickerNameField;
  /** The label of the first chip, which leaves the habit without a label, such as "None". */
  noneLabel: string;
  /**
   * Called with the trimmed name when the person presses Add. Return or resolve `false` to keep
   * the field open, such as after an error; anything else closes it.
   */
  onCreate: (name: string) => boolean | void | Promise<boolean | void>;
  /** Called when the name field opens or closes, such as to clear `createError` and `existing`. */
  onCreateOpenChange?: (open: boolean) => void;
  /** Called with the chosen label's id, or `null` for none. */
  onValueChange?: (value: string | null) => void;
  /** The chosen label when the picker is controlled, `null` for none; pair it with `onValueChange`. */
  value?: string | null;
};

/**
 * Chooses one of the person's labels, or none, in a ChipGroup, and creates a new one in a name
 * field that takes the place of the chips, opened by the New label button after them. When the name is taken it offers the existing label.
 */
export function LabelPicker({
  addLabel,
  adding: addingProp = false,
  addingReason,
  cancelLabel,
  className,
  createDisabled,
  createDisabledReason,
  createError,
  createLabel,
  defaultCreateOpen = false,
  defaultName = '',
  defaultValue,
  existing,
  label,
  labelHidden = false,
  labels,
  nameField,
  noneLabel,
  onCreate,
  onCreateOpenChange,
  onValueChange,
  value,
}: LabelPickerProps) {
  const [own, setOwn] = useState<string | null>(defaultValue ?? null);
  const controlled = value !== undefined;
  const selected = controlled ? value : own;
  const [open, setOpen] = useState(defaultCreateOpen);
  const [name, setName] = useState(defaultName);
  const [empty, setEmpty] = useState(false);
  const [pending, setPending] = useState(false);
  const adding = addingProp || pending;
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const createRef = useRef<HTMLButtonElement>(null);
  const reopenFocus = useRef(false);
  // Focus moves only when the person opens or closes the field, never on the first render.
  const openFocus = useRef(false);

  const choose = (next: string | null) => {
    if (!controlled) setOwn(next);
    onValueChange?.(next);
  };

  const toggle = (next: boolean) => {
    setOpen(next);
    setName('');
    setEmpty(false);
    reopenFocus.current = !next;
    openFocus.current = next;
    onCreateOpenChange?.(next);
  };

  const submit = async () => {
    if (adding) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setEmpty(true);
      inputRef.current?.focus();
      return;
    }
    setPending(true);
    try {
      const result = await onCreate(trimmed);
      if (result !== false) toggle(false);
    } finally {
      setPending(false);
    }
  };

  // Enter adds and Escape cancels; the picker sits inside the product's form, so it has no form.
  const keys = useRef({ submit, cancel: () => toggle(false) });
  useEffect(() => {
    keys.current = { submit, cancel: () => toggle(false) };
  });
  useEffect(() => {
    const input = inputRef.current;
    if (!open || !input) return;
    if (openFocus.current) {
      openFocus.current = false;
      input.focus();
    }
    const onKeyDown = (event: Event) => {
      const key = (event as KeyboardEvent).key;
      if (key === 'Enter') {
        event.preventDefault();
        void keys.current.submit();
      } else if (key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        keys.current.cancel();
      }
    };
    input.addEventListener('keydown', onKeyDown);
    return () => input.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open && reopenFocus.current) {
      reopenFocus.current = false;
      createRef.current?.focus();
    }
  }, [open]);

  const blocked: ButtonDisabledProps = createDisabled
    ? { disabled: true, disabledReason: createDisabledReason }
    : {};
  const busy: ButtonLoadingProps = adding ? { loading: true, loadingReason: addingReason } : {};

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {open ? (
        <>
          <FormField
            action={
              <div data-part="create-actions" className="flex gap-2">
                <Button variant="ghost" onClick={() => toggle(false)}>
                  {cancelLabel}
                </Button>
                <Button variant="soft" icon={Plus} onClick={() => void submit()} {...busy}>
                  {addLabel}
                </Button>
              </div>
            }
            counterLabel={nameField.counterLabel}
            error={empty ? nameField.errorMessages.valueMissing : createError}
            errorMessages={nameField.errorMessages}
            helper={nameField.helper}
            label={nameField.label}
            maxLength={LABEL_NAME_MAX_LENGTH}
            onChange={(event) => {
              setName(event.target.value);
              setEmpty(false);
            }}
            placeholder={nameField.placeholder}
            ref={inputRef}
            value={name}
          />
          {existing && (
            <Button
              variant="soft"
              size="sm"
              icon={Plus}
              className="self-start"
              onClick={() => {
                choose(existing.id);
                toggle(false);
              }}
            >
              {existing.actionLabel}
            </Button>
          )}
        </>
      ) : (
        <ChipGroup
          action={
            <Button
              ref={createRef}
              variant="soft"
              size="sm"
              icon={Plus}
              onClick={() => toggle(true)}
              {...blocked}
            >
              {createLabel}
            </Button>
          }
          allLabel={noneLabel}
          label={label}
          labelHidden={labelHidden}
          onValueChange={choose}
          options={labels.map((item) => ({ label: item.name, value: item.id }))}
          size="md"
          value={selected}
        />
      )}
    </div>
  );
}
