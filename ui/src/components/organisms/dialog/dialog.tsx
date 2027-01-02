import * as RadixDialog from '@radix-ui/react-dialog';
import { type LucideIcon, X } from 'lucide-react';
import { type ReactNode, type RefObject, useId, useRef } from 'react';
import { Button } from '@/components/atoms/button/button';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';
import { useFitParts } from '@/lib/fit-parts';
import {
  modalCard,
  modalPlace,
  responsiveCard,
  sheetCard,
  sheetHeight,
  sheetPlace,
  useSheetHandle,
} from '@/lib/sheet';
import { SoftChanges, SoftExit } from '@/lib/soft-changes';
import { useKeyboardScroll } from '@/lib/use-keyboard-scroll';

export type DialogHeadingLevel = 'h1' | 'h2' | 'h3';
export type DialogSize = 'sm' | 'md' | 'lg' | '2xl';

/** The look of an action: the filled and outlined ones lead with an icon, the ghost one never does. */
export type DialogActionLook =
  | {
      /** The Lucide icon before the label. */
      icon: LucideIcon;
      /** `primary` for the main action, `secondary` for another choice, `danger` to destroy. */
      variant: 'danger' | 'primary' | 'secondary';
    }
  | {
      icon?: never;
      /** `ghost` for the action that keeps things as they are, such as Cancel. */
      variant: 'ghost';
    };

/** One action of the footer, rendered as a Button. */
export type DialogAction = DialogActionLook & {
  /** Disables this action alone and shows this reason in a tooltip, such as "Only online". */
  disabledReason?: string;
  /** Its label, a verb passed by the product in its language, such as "Save" or "Cancel". */
  label: string;
  /**
   * Shows a spinner on this action and blocks the other actions, the X and Escape with this
   * reason until it ends, such as "Saving the goal".
   */
  loadingReason?: string;
  /** Runs when the person picks it; the product then closes the dialog or keeps it open. */
  onSelect: () => void;
};

/** One, two or three actions, from the main one down: the first is the main action. */
export type DialogActions =
  | readonly [DialogAction]
  | readonly [DialogAction, DialogAction]
  | readonly [DialogAction, DialogAction, DialogAction];

export interface DialogProps {
  /**
   * The actions of the footer, from the main one down. Two share one row with the main action on
   * the right; three stack with the main action on top. Without them the X closes the dialog.
   */
  actions?: DialogActions;
  /** The content: a short form, a list of choices or a detail. Too tall, it shows in parts under a PartsProvider, or scrolls. */
  children: ReactNode;
  /**
   * Blocks closing with this reason while it is set: the X and every action are disabled and show
   * it, and Escape does nothing, such as while the content saves on its own.
   */
  closeDisabledReason?: string;
  /** The accessible name of the close button, an X with no visible text, such as "Close". */
  closeLabel: string;
  /** One sentence under the title that says what the dialog is for; it describes the dialog. */
  description?: string;
  /**
   * The level of the title in the page outline: `h1` for a route shown as a dialog, `h2` for a
   * dialog opened from a screen, `h3` inside a section that already has an `h2`.
   */
  headingLevel?: DialogHeadingLevel;
  /**
   * Renders the card in place, always open, with no scrim and without taking the focus: `true` as
   * from 768 px, `sheet` as on a phone. Only for documentation previews, where several dialogs show
   * on one page.
   */
  inline?: boolean | 'sheet';
  /** Runs when the person closes it: the X, Escape or, on a phone, a swipe down on the handle. */
  onClose: () => void;
  /** Whether the dialog is shown; the product owns this state. */
  open: boolean;
  /** The widest the card gets from 768 px: `sm` 360 px, `md` 480 px, `lg` 640 px, `2xl` 960 px. */
  size?: DialogSize;
  /** What the dialog holds, in a few words, such as "Close Read 12 books"; the dialog's name. */
  title: string;
}

const sizeClasses: Record<DialogSize, string> = {
  '2xl': 'md:max-w-(--mk-size-popover-wide)',
  lg: 'md:max-w-(--mk-size-dialog-lg)',
  md: 'md:max-w-(--mk-size-dialog-md)',
  sm: 'md:max-w-(--mk-size-dialog-sm)',
};

/** In place, the card keeps its width whatever the width of the window. */
const inlineSizes: Record<DialogSize, string> = {
  '2xl': 'max-w-(--mk-size-popover-wide)',
  lg: 'max-w-(--mk-size-dialog-lg)',
  md: 'max-w-(--mk-size-dialog-md)',
  sm: 'max-w-(--mk-size-dialog-sm)',
};

// A container, so the StepDialogFields of a form pair its short fields by the width of the card.
const cardClasses =
  '@container flex flex-col bg-surface-elevated text-fg shadow-lg outline-none forced-colors:border forced-colors:border-[CanvasText]';

/** The props that disable a control and say why, or none while nothing blocks it. */
function blockedProps(reason: string | undefined) {
  return reason === undefined ? {} : { disabled: true as const, disabledReason: reason };
}

function ActionButton({ action, blocked }: { action: DialogAction; blocked: string | undefined }) {
  const look: DialogActionLook =
    action.variant === 'ghost'
      ? { variant: 'ghost' }
      : { icon: action.icon, variant: action.variant };
  if (action.loadingReason !== undefined)
    return (
      <Button {...look} fullWidth loading loadingReason={action.loadingReason}>
        {action.label}
      </Button>
    );
  return (
    <Button
      {...look}
      fullWidth
      onClick={action.onSelect}
      {...blockedProps(blocked ?? action.disabledReason)}
    >
      {action.label}
    </Button>
  );
}

/** The content, which takes the focus itself when it scrolls with nothing focusable inside. */
function DialogBody({
  cardRef,
  children,
  inset,
}: {
  cardRef: RefObject<HTMLDivElement | null>;
  children: ReactNode;
  /** Takes back the padding of the card, so the scrollbar sits on its edge. */
  inset: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const parts = useFitParts(ref);
  const scrollable = useKeyboardScroll(ref);
  return (
    <>
      <div
        ref={ref}
        data-part="body"
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={scrollable ? 0 : undefined}
        className={cn(
          'min-h-0 flex-1 overflow-y-auto overscroll-contain scrollbar-brand focus-visible:outline-(length:--mk-border-width-focus) focus-visible:-outline-offset-(--mk-border-width-focus) focus-visible:outline-action focus-visible:outline-solid',
          inset,
        )}
      >
        {children}
      </div>
      {parts}
      <SoftChanges bodyRef={ref} cardRef={cardRef} />
    </>
  );
}

/**
 * A general modal dialog over the screen, built on the Radix dialog primitive: a desktop route
 * shown as an overlay or a content dialog such as closing a goal before its deadline. Below 768 px
 * it rises from the bottom edge with a handle, as BottomSheet does; from 768 px it is centred. It
 * covers the screen with the scrim, keeps the focus inside, starts it on the card and closes with
 * its X, Escape or a swipe down on the handle, unless the product blocks it; a click on the scrim
 * does nothing. For a question
 * before a change to the person's data, use ConfirmDialog. It renders where it is placed, fixed
 * above the page, so put it at the level of the screen.
 */
export function Dialog({
  actions,
  children,
  closeDisabledReason,
  closeLabel,
  description,
  headingLevel = 'h2',
  inline = false,
  onClose,
  open,
  size = 'md',
  title,
}: DialogProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();
  const blocked =
    actions?.find((action) => action.loadingReason !== undefined)?.loadingReason ??
    closeDisabledReason;
  const shape = inline === 'sheet' ? 'sheet' : inline ? 'modal' : undefined;
  const { handle, style } = useSheetHandle({
    blocked: blocked !== undefined,
    inline: shape,
    onClose,
  });

  const heading = (
    <Text
      as={headingLevel}
      {...(inline ? { id: titleId } : {})}
      variant="heading3"
      className="min-w-0 grow"
    >
      {title}
    </Text>
  );
  const lead = description ? (
    <Text as="p" {...(inline ? { id: descriptionId } : {})} variant="bodySm" tone="muted">
      {description}
    </Text>
  ) : null;

  const footer = actions ? (
    actions.length === 3 ? (
      // Stacked, the actions read from the top: the main action, the other choice, then the last.
      <div data-part="footer" data-layout="stacked" className="flex flex-col gap-3">
        {actions.map((action) => (
          <ActionButton key={action.label} action={action} blocked={blocked} />
        ))}
      </div>
    ) : (
      // One action fills the row; two share it in equal widths, the main action on the right. Two
      // labels too long for one row wrap instead of spilling past the card, the main action on top.
      <div
        data-part="footer"
        data-layout="row"
        className="flex flex-wrap-reverse gap-3 *:min-w-fit *:flex-[1_1_0]"
      >
        {[...actions].reverse().map((action) => (
          <ActionButton key={action.label} action={action} blocked={blocked} />
        ))}
      </div>
    )
  ) : null;

  const content = (
    <>
      {handle}
      <div className="flex flex-col gap-1">
        <div className="flex items-start gap-3">
          {inline ? heading : <RadixDialog.Title asChild>{heading}</RadixDialog.Title>}
          <IconButton
            variant="ghost"
            icon={X}
            aria-label={closeLabel}
            className="-my-3 -me-3"
            onClick={onClose}
            {...blockedProps(blocked)}
          />
        </div>
        {lead &&
          (inline ? lead : <RadixDialog.Description asChild>{lead}</RadixDialog.Description>)}
      </div>
      <DialogBody
        cardRef={contentRef}
        inset={
          shape === 'sheet'
            ? '-mx-5 px-5'
            : shape === 'modal'
              ? '-mx-6 px-6'
              : '-mx-5 px-5 md:-mx-6 md:px-6'
        }
      >
        {children}
      </DialogBody>
      {footer}
    </>
  );

  if (inline) {
    return (
      <div
        role="dialog"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        data-size={size}
        className={cn(
          cardClasses,
          'w-full',
          shape === 'sheet' ? cn(sheetCard, 'mx-auto max-w-80') : cn(modalCard, inlineSizes[size]),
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
        if (!next && blocked === undefined) onClose();
      }}
    >
      <RadixDialog.Overlay
        ref={scrimRef}
        data-part="scrim"
        className="fixed inset-0 z-(--mk-z-index-modal) animate-fade-in bg-scrim"
      />
      <RadixDialog.Content
        ref={contentRef}
        aria-modal="true"
        data-size={size}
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
        onEscapeKeyDown={(event) => {
          if (blocked !== undefined) event.preventDefault();
        }}
        onPointerDownOutside={(event) => event.preventDefault()}
        style={style}
        className={cn(
          cardClasses,
          responsiveCard,
          sheetPlace,
          modalPlace,
          sheetHeight,
          sizeClasses[size],
          'fixed z-(--mk-z-index-modal)',
        )}
      >
        {content}
        <SoftExit cardRef={contentRef} scrimRef={scrimRef} />
      </RadixDialog.Content>
    </RadixDialog.Root>
  );
}
