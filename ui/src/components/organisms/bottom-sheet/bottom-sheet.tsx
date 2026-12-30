import * as RadixDialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { type PointerEvent, type ReactNode, useId, useRef, useState } from 'react';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';
import { useFitParts } from '@/lib/fit-parts';
import { SoftChanges, SoftExit } from '@/lib/soft-changes';
import { useKeyboardScroll } from '@/lib/use-keyboard-scroll';

/** How far down, in px, the handle has to be dragged before the sheet closes on release. */
export const BOTTOM_SHEET_SWIPE_CLOSE = 80;

export type BottomSheetInline = 'modal' | 'sheet';

export interface BottomSheetProps {
  /** The content: a short form, a list of choices or a detail. It scrolls when it is too tall. */
  children: ReactNode;
  /** The accessible name of the close button, an X with no visible text, such as "Close". */
  closeLabel: string;
  /** One sentence under the title that says what the sheet is for; it describes the dialog. */
  description?: string;
  /**
   * The actions, such as Cancel and Save, in a row under the content that does not scroll. Each
   * child takes an equal share of the width.
   */
  footer?: ReactNode;
  /**
   * Renders the card in place, always open, with no scrim and without taking the focus: `sheet` as
   * on a phone, `modal` as from 768 px. Only for documentation previews.
   */
  inline?: BottomSheetInline;
  /** Runs when the person closes it: the X, Escape or a swipe down on the handle. */
  onClose: () => void;
  /** Whether the sheet is shown; the product owns this state. */
  open: boolean;
  /** What the sheet holds, in a few words, such as "Log a session"; the dialog's name. */
  title: string;
}

const cardClasses =
  'flex flex-col bg-surface-elevated text-fg shadow-lg outline-none forced-colors:border forced-colors:border-[CanvasText]';
const sheetClasses = 'gap-4 rounded-t-sheet px-5 pt-2 pb-8';
const modalClasses = 'gap-5 rounded-sheet p-6';

/**
 * A panel over the screen for a short task that keeps the person where they are, built on the
 * Radix dialog primitive. Below 768 px it rises from the bottom edge with a handle; from 768 px it
 * is a centred modal. It covers the screen with the scrim, keeps the focus inside, starts it on the
 * panel and closes with its X, Escape or a swipe down on the handle; a click on the scrim does
 * nothing, so a half-filled form is never lost. It renders where it is placed, fixed above the
 * page, so put it at the level of the screen.
 */
export function BottomSheet({
  children,
  closeLabel,
  description,
  footer,
  inline,
  onClose,
  open,
  title,
}: BottomSheetProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const dragStart = useRef<number | null>(null);
  const [dragY, setDragY] = useState(0);
  const titleId = useId();
  const descriptionId = useId();

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    dragStart.current = event.clientY;
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (dragStart.current === null) return;
    setDragY(Math.max(0, event.clientY - dragStart.current));
  };
  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (dragStart.current === null) return;
    const distance = event.clientY - dragStart.current;
    dragStart.current = null;
    setDragY(0);
    if (distance >= BOTTOM_SHEET_SWIPE_CLOSE) onClose();
  };

  const heading = (
    <Text as="h2" {...(inline ? { id: titleId } : {})} variant="heading3" className="min-w-0">
      {title}
    </Text>
  );
  const lead = description ? (
    <Text as="p" {...(inline ? { id: descriptionId } : {})} variant="bodySm" tone="muted">
      {description}
    </Text>
  ) : null;
  const handle = (
    // The handle is a pointer shortcut only: the X and Escape close the sheet from a keyboard.
    <div
      data-part="handle"
      aria-hidden="true"
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      className={cn(
        '-mx-5 flex h-5 shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing',
        inline === 'modal' ? 'hidden' : inline ? '' : 'md:hidden',
      )}
    >
      <span className="h-1 w-9 rounded-full bg-border" />
    </div>
  );

  // A body that scrolls with nothing focusable inside takes the focus itself, so a keyboard can
  // scroll it; a body with a field or a button keeps the first focus on that control.
  const bodyRef = useRef<HTMLDivElement>(null);
  const parts = useFitParts(bodyRef);
  const scrollable = useKeyboardScroll(bodyRef);

  const content = (
    <>
      {handle}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3">
          {inline ? heading : <RadixDialog.Title asChild>{heading}</RadixDialog.Title>}
          <IconButton
            variant="ghost"
            icon={X}
            aria-label={closeLabel}
            className="-my-3 -me-3"
            onClick={onClose}
          />
        </div>
        {lead &&
          (inline ? lead : <RadixDialog.Description asChild>{lead}</RadixDialog.Description>)}
      </div>
      <div
        ref={bodyRef}
        data-part="body"
        // A scroll container a keyboard must reach to scroll (axe scrollable-region-focusable).
        // Its 4 px of padding, taken back by the margins, hold the 44 px hit areas of 36 px
        // controls, which would otherwise overflow the body and make it scroll by 4 px.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={scrollable ? 0 : undefined}
        className="-mx-5 -my-1 min-h-0 flex-1 overflow-y-auto overscroll-contain scrollbar-brand px-5 py-1 focus-visible:outline-(length:--mk-border-width-focus) focus-visible:-outline-offset-(--mk-border-width-focus) focus-visible:outline-action focus-visible:outline-solid"
      >
        {children}
      </div>
      {parts}
      {/* The actions share the row in equal widths; labels too long for one row wrap instead of
          spilling past the sheet, the last action (the main one) on top. */}
      {footer && (
        <div data-part="footer" className="flex flex-wrap-reverse gap-3 *:min-w-fit *:flex-[1_1_0] *:justify-center">
          {footer}
        </div>
      )}
    </>
  );

  if (inline) {
    return (
      <div
        role="dialog"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        data-layout={inline}
        className={cn(
          cardClasses,
          // A phone's 320 px or the modal's 480 px at most, centred in a wider column and narrower in a
          // narrower one, never clipped.
          inline === 'sheet'
            ? cn(sheetClasses, 'mx-auto w-full max-w-80')
            : cn(modalClasses, 'mx-auto w-full max-w-120'),
        )}
      >
        {content}
      </div>
    );
  }

  return (
    <RadixDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <RadixDialog.Overlay
        ref={scrimRef}
        data-part="scrim"
        className="fixed inset-0 z-(--mk-z-index-sheet) animate-fade-in bg-scrim"
      />
      <RadixDialog.Content
        ref={contentRef}
        aria-modal="true"
        {...(description ? {} : { 'aria-describedby': undefined })}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          returnFocusRef.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
          contentRef.current?.focus();
        }}
        // The product opens it from its own control, not a Radix trigger, so the focus goes back there.
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocusRef.current?.focus();
        }}
        onPointerDownOutside={(event) => event.preventDefault()}
        style={dragY > 0 ? { transform: `translateY(${dragY}px)` } : undefined}
        className={cn(
          cardClasses,
          sheetClasses,
          'fixed inset-x-0 bottom-0 z-(--mk-z-index-sheet) max-h-[calc(100dvh-var(--mk-space-12))] animate-sheet-in',
          'md:inset-x-auto md:top-1/2 md:bottom-auto md:left-1/2 md:max-h-[calc(100dvh-2*var(--mk-space-12))] md:w-[calc(100%-2*var(--mk-space-4))] md:max-w-(--mk-container-modal) md:-translate-x-1/2 md:-translate-y-1/2 md:animate-dialog-in',
          'md:gap-5 md:rounded-sheet md:p-6',
        )}
      >
        {content}
        <SoftChanges bodyRef={bodyRef} cardRef={contentRef} />
        <SoftExit cardRef={contentRef} scrimRef={scrimRef} />
      </RadixDialog.Content>
    </RadixDialog.Root>
  );
}
