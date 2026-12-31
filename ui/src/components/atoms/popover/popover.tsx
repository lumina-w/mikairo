import * as RadixPopover from '@radix-ui/react-popover';
import {
  type ReactElement,
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { cn } from '@/lib/cn';
import { createFloatingLayer } from '@/lib/floating-layer';
import { useSheetHandle } from '@/lib/sheet';
import { SoftLeave, type SoftLeaveMotion } from '@/lib/soft-leave';
import { usePhone } from '@/lib/use-phone';

export type PopoverAlign = 'start' | 'center' | 'end';
export type PopoverSide = 'top' | 'bottom';

export interface PopoverProps {
  /**
   * Where the panel lines up with its trigger (or `anchorRef`) along that side: its `start` edge,
   * its `center`, or its `end` edge.
   */
  align?: PopoverAlign;
  /**
   * The element the panel lines up with, when it is not the trigger, such as the whole field whose
   * end button opens it.
   */
  anchorRef?: RefObject<HTMLElement | null>;
  /**
   * Flips the panel to the other side when the viewport has no room. Turn it off to keep the side
   * fixed, as in documentation previews, where the card clips what flips out of it; the panel then
   * floats at every width, never as a sheet.
   */
  avoidCollisions?: boolean;
  /** The content of the panel, such as a Calendar or a TimeList. */
  children: ReactNode;
  /** Extra classes for the panel, such as its padding or a maximum width; never to restyle it. */
  className?: string;
  /** Opens the panel from the first render when the state is not owned with `open`. */
  defaultOpen?: boolean;
  /** Names the panel for assistive technology, such as "Choose a date". */
  label: string;
  /**
   * Runs when the panel opens, before the focus moves to its first control. Call
   * `event.preventDefault()` when the content focuses its own control, such as a Calendar's day.
   */
  onOpenAutoFocus?: (event: Event) => void;
  /** Makes the panel as wide as its anchor (or trigger), and at least as wide as its content. */
  matchAnchorWidth?: boolean;
  /** Runs when the panel opens or closes; pair it with `open` to own the state. */
  onOpenChange?: (open: boolean) => void;
  /** Whether the panel is open, when the product owns the state. */
  open?: boolean;
  /**
   * Where the panel sits, 4 px from its trigger: below it (`bottom`) or above it (`top`). It flips
   * to the other side when there is no room, unless `avoidCollisions` is off.
   */
  side?: PopoverSide;
  /**
   * The element that opens the panel: one button, such as an IconButton or a Button. It receives
   * the click handler, `aria-haspopup="dialog"`, `aria-expanded` and `aria-controls`.
   */
  trigger: ReactElement;
}

/**
 * On a phone Radix's wrapper stops following the trigger: it spans the bottom edge of the screen,
 * and its own scrim takes the press outside, so no control under it is pressed by accident.
 */
const sheetLayer = [
  '[&_[data-radix-popper-content-wrapper]]:inset-x-0!',
  '[&_[data-radix-popper-content-wrapper]]:top-auto!',
  '[&_[data-radix-popper-content-wrapper]]:bottom-0!',
  '[&_[data-radix-popper-content-wrapper]]:min-w-0!',
  '[&_[data-radix-popper-content-wrapper]]:transform-none!',
  '[&_[data-radix-popper-content-wrapper]]:before:pointer-events-auto',
  '[&_[data-radix-popper-content-wrapper]]:before:fixed',
  '[&_[data-radix-popper-content-wrapper]]:before:inset-0',
  '[&_[data-radix-popper-content-wrapper]]:before:touch-none',
  '[&_[data-radix-popper-content-wrapper]]:before:animate-fade-in',
  '[&_[data-radix-popper-content-wrapper]]:before:bg-scrim',
];

/** A panel goes back to its trigger and a sheet back down, from where the finger dropped it. */
const leaveOf = (panel: HTMLElement, dragged: number): SoftLeaveMotion => ({
  dragged,
  duration: 'sheet',
  to: panel.dataset.sheet
    ? `translateY(calc(${String(dragged)}px + var(--mk-space-4)))`
    : `translateY(calc(${panel.dataset.side === 'top' ? '1' : '-1'} * var(--mk-space-2)))`,
});

/** The panel as a sheet; after `className`, whose width and padding are those of the floating one. */
const sheetPanel =
  'relative max-h-[calc(100dvh-var(--mk-space-12))] w-full max-w-none min-w-0 animate-sheet-in rounded-none rounded-t-sheet border-x-0 border-b-0 px-5 pt-2 pb-8';

/**
 * A panel that floats next to its trigger, built on the Radix popover primitive. It opens on the
 * trigger, moves the focus into itself, keeps it there with Tab, and closes with Escape or a
 * click outside. Escape returns the focus to the trigger; after a click outside it stays where the
 * person clicked. The panel renders in a portal, in a layer of its own at the end of the body that
 * scrolls with the page, so no container with hidden overflow clips it and it never trails its
 * trigger; it carries the theme of the trigger's closest `data-theme` scope. The layer is made
 * when the popover mounts, so a popover inside a modal dialog is not hidden with the page. Below
 * 768 px the same panel is a sheet that rises from the bottom edge over a scrim, with a handle
 * that closes it when it is swiped down. It closes at once, and an inert copy of it fades away.
 */
export function Popover({
  align = 'start',
  anchorRef,
  avoidCollisions = true,
  children,
  className,
  defaultOpen,
  label,
  matchAnchorWidth = false,
  onOpenAutoFocus,
  onOpenChange,
  open,
  side = 'bottom',
  trigger,
}: PopoverProps) {
  // Sits beside the trigger, so the panel can read the theme scope it leaves through the portal.
  const probe = useRef<HTMLSpanElement>(null);
  const [theme, setTheme] = useState<string>();
  const [inPlace, setInPlace] = useState(false);
  const [layer, setLayer] = useState<HTMLElement>();
  const phone = usePhone();
  const sheet = phone && avoidCollisions && !inPlace;
  const [ownOpen, setOwnOpen] = useState(defaultOpen ?? false);
  const changeOpen = (next: boolean) => {
    setOwnOpen(next);
    onOpenChange?.(next);
  };
  const contentRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLElement>(null);
  const dragged = useRef(0);
  const { handle, style } = useSheetHandle({
    inline: 'sheet',
    onClose: () => {
      // The sheet leaves from where the finger dropped it.
      const { transform } = contentRef.current?.style ?? {};
      dragged.current = Number.parseFloat(transform?.replace('translateY(', '') ?? '') || 0;
      changeOpen(false);
    },
  });
  const shown = open ?? ownOpen;
  useLayoutEffect(() => {
    if (shown) dragged.current = 0;
  });
  useLayoutEffect(() => {
    const node = probe.current;
    if (!node) return;
    setTheme(node.closest('[data-theme]')?.getAttribute('data-theme') ?? undefined);
    // A docs preview shows its open panels in place, however narrow the window is.
    setInPlace(node.closest('[data-theme-preview]') !== null);
    const created = createFloatingLayer(node.ownerDocument, 'var(--mk-z-index-popover)');
    setLayer(created);
    return () => created.remove();
  }, []);
  useLayoutEffect(() => {
    if (!layer || !sheet) return;
    // A transformed layer would hold the sheet at the start of the document, not on the screen.
    const { position, transform } = layer.style;
    Object.assign(layer.style, { position: 'fixed', transform: 'none' });
    layer.classList.add(...sheetLayer);
    return () => {
      Object.assign(layer.style, { position, transform });
      layer.classList.remove(...sheetLayer);
    };
  }, [layer, sheet]);

  return (
    <RadixPopover.Root open={shown} onOpenChange={changeOpen}>
      {anchorRef && <RadixPopover.Anchor virtualRef={anchorRef} />}
      <span ref={probe} hidden />
      <RadixPopover.Trigger asChild>{trigger}</RadixPopover.Trigger>
      {layer && (
        <RadixPopover.Portal container={layer}>
          <RadixPopover.Content
            ref={contentRef}
            data-theme={theme}
            data-sheet={sheet || undefined}
            aria-label={label}
            align={align}
            side={side}
            sideOffset={4}
            avoidCollisions={avoidCollisions}
            collisionPadding={8}
            onOpenAutoFocus={onOpenAutoFocus}
            className={cn(
              'z-(--mk-z-index-popover) max-h-(--radix-popover-content-available-height) max-w-(--radix-popover-content-available-width) overflow-y-auto overscroll-contain rounded-card border border-border bg-surface-elevated p-3 text-fg shadow-float scrollbar-brand data-[side=top]:[--popover-from:var(--mk-space-2)]',
              !sheet && 'animate-popover-in',
              // At least as wide as the trigger, wider for its content, never past the room on screen.
              matchAnchorWidth && 'w-max min-w-(--radix-popover-trigger-width)',
              className,
              sheet && sheetPanel,
            )}
            style={sheet ? style : undefined}
          >
            {sheet && handle}
            {children}
            <SoftLeave
              contentRef={contentRef}
              copyRef={copyRef}
              motionFor={(panel) => leaveOf(panel, dragged.current)}
            />
          </RadixPopover.Content>
        </RadixPopover.Portal>
      )}
    </RadixPopover.Root>
  );
}
