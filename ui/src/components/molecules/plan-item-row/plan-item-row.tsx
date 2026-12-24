import { History, X } from 'lucide-react';
import { type PointerEvent, useId, useState } from 'react';
import { Checkbox } from '@/components/atoms/checkbox/checkbox';
import { DragHandle, type DragHandleDirection } from '@/components/atoms/drag-handle/drag-handle';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { StatusPill } from '@/components/atoms/status-pill/status-pill';
import { cn } from '@/lib/cn';

export type PlanItemRowElement = 'div' | 'li';

/**
 * `run` while the session runs or in its history, with a checkbox that ticks the item; `setup`
 * while the plan is prepared, with no checkbox, since nothing is done yet.
 */
export type PlanItemRowVariant = 'run' | 'setup';

/** The drag handle of the item, which reorders the plan with a pointer or the arrow keys. */
export interface PlanItemRowMove {
  /** How to move the item with the keyboard, read as the handle's description. */
  instructions: string;
  /** The name of the handle, with the item in it, such as "Move Buy running shoes". */
  label: string;
  /** Runs with `up` or `down` when the person presses an arrow key on the handle. */
  onMove: (direction: DragHandleDirection) => void;
  /** Runs when a pointer presses the handle, so the list can start dragging the item. */
  onPointerDown?: (event: PointerEvent<HTMLButtonElement>) => void;
}

/** The button that takes the item out of the plan; the item stays in the backlog. */
export interface PlanItemRowRemove {
  /** The name of the button, with the item in it, such as "Remove Buy running shoes from the plan". */
  label: string;
  /** Runs when the person presses the button. */
  onRemove: () => void;
}

/** An item left pending by the previous session of the habit carries a badge that says so. */
export type PlanItemRowMovedProps =
  | {
      /** Marks an item that came from the previous session (`moved`); it needs `movedLabel`. */
      moved?: false;
      /** The badge in words, such as "Moved"; it also describes the checkbox. */
      movedLabel?: never;
    }
  | {
      moved: true;
      movedLabel: string;
    };

/** A plan that can still change, or a past plan shown as it was, with the reason. */
export type PlanItemRowReadOnlyProps =
  | {
      /** Shows the item without the handle and the remove button, such as a closed session's plan. */
      readOnly?: false;
      /** Why the item cannot change, shown on the checkbox, such as "The session has ended". */
      readOnlyReason?: never;
    }
  | {
      readOnly: true;
      readOnlyReason: string;
    };

export type PlanItemRowProps = PlanItemRowMovedProps &
  PlanItemRowReadOnlyProps & {
    /** `li` inside a list (`ul`) of the plan, `div` elsewhere. */
    as?: PlanItemRowElement;
    /** Extra classes for layout, such as a margin; never to restyle the row. */
    className?: string;
    /** Whether the item is done when it is uncontrolled. */
    defaultDone?: boolean;
    /** Draws a `border` line above the row unless it is the first child of its container. */
    divider?: boolean;
    /** Whether the item is done (`done`), when the product owns the state; pair it with `onDoneChange`. */
    done?: boolean;
    /** The drag handle of the item; left out, the item cannot be moved. */
    move?: PlanItemRowMove;
    /** Runs with the new state when the person ticks or unticks the item. */
    onDoneChange?: (done: boolean) => void;
    /** The button that takes the item out of the plan; left out, the row has none. */
    remove?: PlanItemRowRemove;
    /** The title of the backlog item, 1 to 120 characters; it names the checkbox. */
    title: string;
    /** `run` with a checkbox, or `setup` without one while the plan is prepared; `run` by default. */
    variant?: PlanItemRowVariant;
  };

/**
 * One item of a focus session's plan. While the session runs, a checkbox named by the title ticks
 * it, which also marks it done in the backlog; while the plan is prepared, the row has no
 * checkbox. A handle reorders the plan, a button takes the item out of it, and a badge marks an
 * item moved from the previous session. Every control works offline; a closed session's plan is
 * read only.
 */
export function PlanItemRow(props: PlanItemRowProps) {
  const {
    as: Root = 'div',
    className,
    defaultDone,
    divider = false,
    done,
    move,
    onDoneChange,
    remove,
    title,
    variant = 'run',
  } = props;
  const baseId = useId();
  const checkboxId = `${baseId}-done`;
  const movedId = `${baseId}-moved`;
  const [ownDone, setOwnDone] = useState(defaultDone ?? false);
  const isDone = variant === 'run' && (done ?? ownDone);
  const editable = !props.readOnly;
  const blocked = props.readOnly
    ? { disabled: true as const, disabledReason: props.readOnlyReason }
    : {};

  const badge = props.moved ? (
    <span id={movedId} className="inline-flex">
      <StatusPill icon={History} tone="info">
        {props.movedLabel}
      </StatusPill>
    </span>
  ) : null;

  return (
    <Root
      data-done={isDone || undefined}
      data-moved={props.moved || undefined}
      data-variant={variant}
      className={cn(
        'flex min-h-tap list-none items-start gap-1',
        divider && 'border-border not-first:border-t',
        className,
      )}
    >
      {editable && move && (
        <DragHandle
          aria-label={move.label}
          instructions={move.instructions}
          onMove={move.onMove}
          onPointerDown={move.onPointerDown}
        />
      )}
      {variant === 'run' && (
        <Checkbox
          {...blocked}
          id={checkboxId}
          checked={isDone}
          aria-describedby={props.moved ? movedId : undefined}
          onChange={(event) => {
            const next = event.currentTarget.checked;
            if (done === undefined) setOwnDone(next);
            onDoneChange?.(next);
          }}
        />
      )}
      <span className="flex min-h-tap min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 py-2.5">
        {variant === 'run' ? (
          <label
            htmlFor={checkboxId}
            className={cn(
              'min-w-0 break-words text-style-body transition-control',
              isDone ? 'text-fg-muted line-through' : 'text-fg',
              props.readOnly ? 'cursor-not-allowed' : 'cursor-pointer',
            )}
          >
            {title}
          </label>
        ) : (
          <span className="min-w-0 break-words text-style-body text-fg">{title}</span>
        )}
        {badge}
      </span>
      {editable && remove && (
        <IconButton variant="ghost" icon={X} aria-label={remove.label} onClick={remove.onRemove} />
      )}
    </Root>
  );
}
