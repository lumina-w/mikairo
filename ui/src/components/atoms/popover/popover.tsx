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
   * fixed, as in documentation previews, where the card clips what flips out of it.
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
 * A panel that floats next to its trigger, built on the Radix popover primitive. It opens on the
 * trigger, moves the focus into itself, keeps it there with Tab, and closes with Escape or a
 * click outside. Escape returns the focus to the trigger; after a click outside it stays where the
 * person clicked. The panel renders in a portal, in a layer of its own at the end of the body that
 * scrolls with the page, so no container with hidden overflow clips it and it never trails its
 * trigger; it carries the theme of the trigger's closest `data-theme` scope. The layer is made
 * when the popover mounts, so a popover inside a modal dialog is not hidden with the page.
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
  const [layer, setLayer] = useState<HTMLElement>();
  useLayoutEffect(() => {
    const node = probe.current;
    if (!node) return;
    setTheme(node.closest('[data-theme]')?.getAttribute('data-theme') ?? undefined);
    const created = createFloatingLayer(node.ownerDocument, 'var(--mk-z-index-popover)');
    setLayer(created);
    return () => created.remove();
  }, []);

  return (
    <RadixPopover.Root defaultOpen={defaultOpen} open={open} onOpenChange={onOpenChange}>
      {anchorRef && <RadixPopover.Anchor virtualRef={anchorRef} />}
      <span ref={probe} hidden />
      <RadixPopover.Trigger asChild>{trigger}</RadixPopover.Trigger>
      {layer && (
        <RadixPopover.Portal container={layer}>
          <RadixPopover.Content
            data-theme={theme}
            aria-label={label}
            align={align}
            side={side}
            sideOffset={4}
            avoidCollisions={avoidCollisions}
            collisionPadding={8}
            onOpenAutoFocus={onOpenAutoFocus}
            className={cn(
              'z-(--mk-z-index-popover) max-h-(--radix-popover-content-available-height) max-w-(--radix-popover-content-available-width) animate-fade-in overflow-y-auto overscroll-contain rounded-card border border-border bg-surface-elevated p-3 text-fg shadow-float scrollbar-brand',
              // At least as wide as the trigger, wider for its content, never past the room on screen.
              matchAnchorWidth && 'w-max min-w-(--radix-popover-trigger-width)',
              className,
            )}
          >
            {children}
          </RadixPopover.Content>
        </RadixPopover.Portal>
      )}
    </RadixPopover.Root>
  );
}
