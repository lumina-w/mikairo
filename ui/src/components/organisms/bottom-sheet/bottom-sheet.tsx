import * as RadixDialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { type ReactNode, useId, useRef } from 'react';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';
import { useFitParts } from '@/lib/fit-parts';
import {
  modalCard,
  modalPlace,
  responsiveCard,
  SHEET_SWIPE_CLOSE,
  sheetCard,
  sheetHeight,
  type SheetInline,
  sheetPlace,
  useSheetHandle,
} from '@/lib/sheet';
import { SoftChanges, SoftExit } from '@/lib/soft-changes';
import { useKeyboardScroll } from '@/lib/use-keyboard-scroll';

/** How far down, in px, the handle has to be dragged before the sheet closes on release. */
export const BOTTOM_SHEET_SWIPE_CLOSE = SHEET_SWIPE_CLOSE;

export type BottomSheetInline = SheetInline;

export interface BottomSheetProps {
  /**
   * Where what the sheet shows sits, a Breadcrumb, under the title and the description. It does not
   * scroll with the content (owner, 31-12-2026).
   */
  breadcrumb?: ReactNode;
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

/**
 * A panel over the screen for a short task that keeps the person where they are, built on the
 * Radix dialog primitive. Below 768 px it rises from the bottom edge with a handle; from 768 px it
 * is a centred modal. It covers the screen with the scrim, keeps the focus inside, starts it on the
 * panel and closes with its X, Escape or a swipe down on the handle; a click on the scrim does
 * nothing, so a half-filled form is never lost. It renders where it is placed, fixed above the
 * page, so put it at the level of the screen.
 */
export function BottomSheet({
  breadcrumb,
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
  const titleId = useId();
  const descriptionId = useId();

  const { handle, style } = useSheetHandle({ inline, onClose });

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
        {breadcrumb && <div data-part="breadcrumb">{breadcrumb}</div>}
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
        <div
          data-part="footer"
          className="flex flex-wrap-reverse gap-3 *:min-w-fit *:flex-[1_1_0] *:justify-center"
        >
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
            ? cn(sheetCard, 'mx-auto w-full max-w-80')
            : cn(modalCard, 'mx-auto w-full max-w-120'),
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
        style={style}
        className={cn(
          cardClasses,
          responsiveCard,
          sheetPlace,
          modalPlace,
          sheetHeight,
          'fixed z-(--mk-z-index-sheet) md:max-w-(--mk-container-modal)',
        )}
      >
        {content}
        <SoftChanges bodyRef={bodyRef} cardRef={contentRef} />
        <SoftExit cardRef={contentRef} scrimRef={scrimRef} />
      </RadixDialog.Content>
    </RadixDialog.Root>
  );
}
