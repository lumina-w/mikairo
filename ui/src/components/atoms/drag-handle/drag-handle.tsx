import { GripVertical } from 'lucide-react';
import { type KeyboardEvent, type PointerEvent, useId } from 'react';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';

export type DragHandleDirection = 'up' | 'down';

/**
 * A disabled handle stays focusable (`aria-disabled`), ignores the pointer and the arrow keys,
 * and says why in a tooltip, on hover and on focus.
 */
export type DragHandleDisabledProps =
  | {
      /** Keeps the handle focusable but inert; it then needs `disabledReason`. */
      disabled?: false;
      /** Why the item cannot move now, such as being offline, shown in a tooltip. */
      disabledReason?: never;
    }
  | {
      /** Keeps the handle focusable but inert; it then needs `disabledReason`. */
      disabled: true;
      /** Why the item cannot move now, such as being offline, shown in a tooltip. */
      disabledReason: string;
    };

export type DragHandleProps = DragHandleDisabledProps & {
  /**
   * The name of the handle, with the item in it, passed by the product in its language, such as
   * "Move Buy running shoes".
   */
  'aria-label': string;
  /**
   * How to move the item with the keyboard, passed by the product in its language, such as "Use
   * the up and down arrow keys to move it". It is read as the handle's description.
   */
  instructions: string;
  /** Called with `up` or `down` when the person presses the up or down arrow key on the handle. */
  onMove: (direction: DragHandleDirection) => void;
  /**
   * Called when a pointer presses the handle, so the list can start dragging the item; the
   * handle stops the page from scrolling under a touch drag.
   */
  onPointerDown?: (event: PointerEvent<HTMLButtonElement>) => void;
};

/**
 * The grip that moves an item of a sortable list, such as a backlog item: a ghost IconButton with
 * the grip icon. A pointer drags it, and the up and down arrow keys move it one place, so a
 * keyboard does everything a pointer does. The list reorders the items and announces where the
 * item landed; the handle only reports the move.
 */
export function DragHandle({
  'aria-label': ariaLabel,
  disabled = false,
  disabledReason,
  instructions,
  onMove,
  onPointerDown,
}: DragHandleProps) {
  const instructionsId = useId();
  const disabledProps = disabled
    ? { disabled: true as const, disabledReason: disabledReason as string }
    : {};
  return (
    <>
      <IconButton
        {...disabledProps}
        icon={GripVertical}
        aria-label={ariaLabel}
        aria-describedby={instructionsId}
        className={disabled ? undefined : 'cursor-grab touch-none active:cursor-grabbing'}
        onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
          if (disabled || event.altKey || event.ctrlKey || event.metaKey) return;
          if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault();
            onMove(event.key === 'ArrowUp' ? 'up' : 'down');
          }
        }}
        onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
          if (disabled) return;
          onPointerDown?.(event);
        }}
      />
      <VisuallyHidden id={instructionsId}>{instructions}</VisuallyHidden>
    </>
  );
}
