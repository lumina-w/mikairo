import { type CSSProperties, type PointerEvent, type ReactNode, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

/** How far down, in px, the handle has to be dragged before the sheet closes on release. */
export const SHEET_SWIPE_CLOSE = 80;

/** A dialog drawn in place for the docs: as on a phone, or as from 768 px. */
export type SheetInline = 'modal' | 'sheet';

/** Below 768 px every dialog is a sheet: the full width, on the bottom edge, rising into place. */
export const sheetPlace = 'inset-x-0 bottom-0 animate-sheet-in';

/** From 768 px every dialog is a card centred on the screen. */
export const modalPlace =
  'md:inset-x-auto md:top-1/2 md:bottom-auto md:left-1/2 md:w-[calc(100%-2*var(--mk-space-4))] md:-translate-x-1/2 md:-translate-y-1/2 md:animate-dialog-in';

/** The tallest a card gets: 48 px short of the screen as a sheet, and on both sides as a modal. */
export const sheetHeight =
  'max-h-[calc(100dvh-var(--mk-space-12))] md:max-h-[calc(100dvh-2*var(--mk-space-12))]';

/** The corner and the padding of a sheet, and those of the card from 768 px. */
export const sheetCard = 'gap-4 rounded-t-sheet px-5 pt-2 pb-8';
export const modalCard = 'gap-5 rounded-sheet p-6';
export const responsiveCard = cn(sheetCard, 'md:gap-5 md:rounded-sheet md:p-6');

/**
 * The handle of a sheet and the style that makes the card follow it. Dragged far enough down, it
 * closes the sheet; while `blocked`, it does nothing. It is a pointer shortcut only: the X and
 * Escape close the sheet from a keyboard.
 */
export function useSheetHandle({
  blocked = false,
  inline,
  onClose,
}: {
  blocked?: boolean;
  inline?: SheetInline;
  onClose: () => void;
}): { handle: ReactNode; style: CSSProperties | undefined } {
  const dragStart = useRef<number | null>(null);
  const [dragY, setDragY] = useState(0);

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (blocked) return;
    dragStart.current = event.clientY;
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (dragStart.current === null) return;
    setDragY(Math.max(0, event.clientY - dragStart.current));
  };
  const drop = () => {
    dragStart.current = null;
    setDragY(0);
  };
  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (dragStart.current === null) return;
    const distance = event.clientY - dragStart.current;
    drop();
    if (distance >= SHEET_SWIPE_CLOSE && !blocked) onClose();
  };

  return {
    handle: (
      <div
        data-part="handle"
        aria-hidden="true"
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={drop}
        className={cn(
          '-mx-5 flex h-5 shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing',
          inline === 'modal' ? 'hidden' : inline ? '' : 'md:hidden',
        )}
      >
        <span className="h-1 w-9 rounded-full bg-border" />
      </div>
    ),
    style: dragY > 0 ? { transform: `translateY(${dragY}px)` } : undefined,
  };
}
