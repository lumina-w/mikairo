import { Ellipsis } from 'lucide-react';
import { type PointerEvent, useId, useState } from 'react';
import { Checkbox } from '@/components/atoms/checkbox/checkbox';
import { DragHandle, type DragHandleDirection } from '@/components/atoms/drag-handle/drag-handle';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Text } from '@/components/atoms/text/text';
import { InlineTextField } from '@/components/molecules/inline-text-field/inline-text-field';
import { Menu, type MenuItem } from '@/components/molecules/menu/menu';
import { cn } from '@/lib/cn';

export type BacklogItemRowElement = 'div' | 'li';

/** The drag handle of the item, which moves it in its list with a pointer or the arrow keys. */
export interface BacklogItemRowMove {
  /** How to move the item with the keyboard, read as the handle's description. */
  instructions: string;
  /** The name of the handle, with the item in it, such as "Move Buy running shoes". */
  label: string;
  /** Runs with `up` or `down` when the person presses an arrow key on the handle. */
  onMove: (direction: DragHandleDirection) => void;
  /** Runs when a pointer presses the handle, so the list can start dragging the item. */
  onPointerDown?: (event: PointerEvent<HTMLButtonElement>) => void;
}

/** The texts of the field that edits the title in place, translated by the product. */
export interface BacklogItemRowRenameField {
  /** Names the cancel button of the field, such as "Cancel". */
  cancelLabel: string;
  /** The accessible text of the counter, such as "17 of 120 characters". */
  counterLabel: (length: number, maxLength: number) => string;
  /** A message from the product that refuses the title, shown under the field and announced. */
  error?: string;
  /** A short visible hint under the field, such as "Enter saves it, Esc cancels". */
  helper?: string;
  /** Names the field, with the item in it, such as "Rename Buy running shoes". */
  label: string;
  /** The most characters of an item title; 120 by default, as the API takes. */
  maxLength?: number;
  /** An example of a title in `fg-subtle`, such as "Item name". */
  placeholder: string;
  /** Names the save button of the field, such as "Save". */
  saveLabel: string;
  /** Shown as an error when Enter is pressed with a blank title. */
  tooShortMessage: string;
}

/** The menu of the item, such as Rename, Move to a stage, Move up, Move down and Delete. */
export type BacklogItemRowActionsProps =
  | {
      /** The actions of the item's menu, built by the product; left out, the item has no menu. */
      actions?: never;
      /** Names the menu and its button, with the item in it, such as "Actions for Buy shoes". */
      actionsLabel?: never;
    }
  | {
      actions: MenuItem[];
      actionsLabel: string;
    };

/** The day the item was done, shown on a done item under its title. */
export type BacklogItemRowDoneAtProps =
  | {
      /** The instant the item was done (`done_at`), as an ISO 8601 date and time. */
      doneAt?: never;
      /** The day in words, from the formatted day, such as `(day) => \`Done on ${day}\``. */
      doneAtLabel?: never;
    }
  | {
      doneAt: string;
      doneAtLabel: (formattedDay: string) => string;
    };

/**
 * Editable, blocked for now with the reason (offline: every control stays in place and
 * focusable), or read only (an archived habit: no handle and no menu, the checkbox says why).
 */
export type BacklogItemRowEditProps =
  | {
      /** Blocks the checkbox, the handle and the menu, such as offline; it needs `disabledReason`. */
      disabled?: false;
      /** Why the item cannot be edited now, such as "Connect to edit the backlog". */
      disabledReason?: never;
      /** Shows the item without the handle and the menu, such as on an archived habit. */
      readOnly?: false;
      /** Why the item cannot change, shown on the checkbox, such as "The habit is archived". */
      readOnlyReason?: never;
    }
  | {
      disabled: true;
      disabledReason: string;
      readOnly?: false;
      readOnlyReason?: never;
    }
  | {
      disabled?: false;
      disabledReason?: never;
      readOnly: true;
      readOnlyReason: string;
    };

/** The title shows, or a field edits it in place. */
export type BacklogItemRowRenameProps =
  | {
      /** Runs on Enter with the new title, trimmed. */
      onRename?: (title: string) => void;
      /** Runs on Escape; the product leaves the rename then. */
      onRenameCancel?: () => void;
      /** The texts of the rename field. */
      renameField?: BacklogItemRowRenameField;
      /** Shows the rename field in place of the title, with the focus in it and the title selected. */
      renaming?: false;
    }
  | {
      onRename: (title: string) => void;
      onRenameCancel: () => void;
      renameField: BacklogItemRowRenameField;
      renaming: true;
    };

export type BacklogItemRowProps = BacklogItemRowActionsProps &
  BacklogItemRowDoneAtProps &
  BacklogItemRowEditProps &
  BacklogItemRowRenameProps & {
    /** `li` inside a list (`ul`) of items, `div` elsewhere. */
    as?: BacklogItemRowElement;
    /** Extra classes for layout, such as a margin; never to restyle the row. */
    className?: string;
    /** The options of `Intl.DateTimeFormat` for the done day; the day and the short month by default. */
    dateFormat?: Intl.DateTimeFormatOptions;
    /** Whether the item is done when it is uncontrolled. */
    defaultDone?: boolean;
    /** Draws a `border` line above the row unless it is the first child of its container. */
    divider?: boolean;
    /** Whether the item is done, when the product owns the state; pair it with `onDoneChange`. */
    done?: boolean;
    /** The BCP 47 locale of the done day, such as `es-CO`; the browser's by default. */
    locale?: string;
    /** The drag handle of the item; left out, the item cannot be moved, such as a done item. */
    move?: BacklogItemRowMove;
    /** Runs with the new state when the person checks or unchecks the item. */
    onDoneChange?: (done: boolean) => void;
    /** The time zone of the done day, such as `America/Bogota`; the browser's by default. */
    timeZone?: string;
    /** The title of the item (`BacklogItem.title`), 1 to 120 characters; it names the checkbox. */
    title: string;
  };

const defaultDateFormat: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };

/**
 * One item of a calendar habit's backlog: a checkbox named by the title marks it done, a drag
 * handle moves it, and a menu holds its actions. Rename swaps the title for an inline field and
 * hides the menu until it ends. A done
 * item shows its title struck through and the day it was done. Offline, every control stays
 * focusable and says why it does nothing; on an archived habit the row is read only.
 */
export function BacklogItemRow(props: BacklogItemRowProps) {
  const {
    as: Root = 'div',
    className,
    dateFormat = defaultDateFormat,
    defaultDone,
    divider = false,
    done,
    locale,
    move,
    onDoneChange,
    timeZone,
    title,
  } = props;
  const baseId = useId();
  const checkboxId = `${baseId}-done`;
  const doneAtId = `${baseId}-done-at`;
  const reason = props.disabled
    ? props.disabledReason
    : props.readOnly
      ? props.readOnlyReason
      : undefined;
  const blocked = reason ? { disabled: true as const, disabledReason: reason } : {};
  const editable = !props.readOnly;
  const editing = Boolean(props.renaming) && !reason;
  const [ownDone, setOwnDone] = useState(defaultDone ?? false);
  const isDone = done ?? ownDone;
  const doneDay = props.doneAt
    ? new Intl.DateTimeFormat(locale, { ...dateFormat, timeZone }).format(new Date(props.doneAt))
    : undefined;

  return (
    <Root
      data-done={isDone || undefined}
      className={cn(
        'flex min-h-tap list-none items-start gap-1',
        divider && 'border-border not-first:border-t',
        className,
      )}
    >
      {editable && move && (
        <DragHandle
          {...blocked}
          aria-label={move.label}
          instructions={move.instructions}
          onMove={move.onMove}
          onPointerDown={move.onPointerDown}
        />
      )}
      <Checkbox
        {...blocked}
        id={checkboxId}
        checked={isDone}
        // While the field replaces the title, the title still names the checkbox.
        aria-label={editing ? title : undefined}
        aria-describedby={doneDay ? doneAtId : undefined}
        onChange={(event) => {
          const next = event.currentTarget.checked;
          if (done === undefined) setOwnDone(next);
          onDoneChange?.(next);
        }}
      />
      {editing && props.renaming ? (
        <InlineTextField
          mode="rename"
          saveLabel={props.renameField.saveLabel}
          cancelLabel={props.renameField.cancelLabel}
          className="min-w-0 flex-1 py-1"
          defaultValue={title}
          label={props.renameField.label}
          placeholder={props.renameField.placeholder}
          counterLabel={props.renameField.counterLabel}
          tooShortMessage={props.renameField.tooShortMessage}
          helper={props.renameField.helper}
          error={props.renameField.error}
          maxLength={props.renameField.maxLength ?? 120}
          locale={locale}
          onSubmit={props.onRename}
          onCancel={props.onRenameCancel}
        />
      ) : (
        <span className="flex min-h-tap min-w-0 flex-1 flex-col justify-center gap-0.5 py-2.5">
          <label
            htmlFor={checkboxId}
            className={cn(
              'break-words text-style-body transition-control',
              isDone ? 'text-fg-muted line-through' : 'text-fg',
              reason ? 'cursor-not-allowed' : 'cursor-pointer',
            )}
          >
            {title}
          </label>
          {doneDay && props.doneAtLabel && (
            <Text as="span" id={doneAtId} variant="caption" tone="muted">
              <time dateTime={props.doneAt}>{props.doneAtLabel(doneDay)}</time>
            </Text>
          )}
        </span>
      )}
      {editable &&
        !editing &&
        props.actions &&
        (reason ? (
          <IconButton icon={Ellipsis} aria-label={props.actionsLabel} {...blocked} />
        ) : (
          <Menu
            label={props.actionsLabel}
            items={props.actions}
            trigger={<IconButton icon={Ellipsis} aria-label={props.actionsLabel} />}
          />
        ))}
    </Root>
  );
}
