import * as RadixAlertDialog from '@radix-ui/react-alert-dialog';
import { type LucideIcon, X } from 'lucide-react';
import { type ReactNode, useId, useRef } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Icon } from '@/components/atoms/icon/icon';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';
import {
  modalCard,
  modalPlace,
  responsiveCard,
  sheetCard,
  sheetPlace,
  useSheetHandle,
} from '@/lib/sheet';
import { SoftExit } from '@/lib/soft-changes';

export type ConfirmDialogTone = 'default' | 'destructive';

/** A third choice between keeping things as they are and confirming, such as "Archive instead". */
export interface ConfirmDialogAlternative {
  /** The Lucide icon before its label. */
  icon: LucideIcon;
  /** Its label, passed by the product in its language. */
  label: string;
  /** Runs when the person picks it; the product then closes the dialog. */
  onSelect: () => void;
}

export interface ConfirmDialogProps {
  /** A third action, which stacks the three actions in a column, the confirm action on top. */
  alternative?: ConfirmDialogAlternative;
  /** What happens if the person confirms, in one or two sentences, such as a date or a count. */
  children: ReactNode;
  /** Names the action that keeps things as they are, such as "Cancel" or "Sign out". */
  cancelLabel: string;
  /** The accessible name of the close button, an X with no visible text, such as "Close". */
  closeLabel: string;
  /** The Lucide icon of the confirm action. */
  confirmIcon: LucideIcon;
  /** Names the confirm action with its verb, short enough for half a row, such as "Delete". */
  confirmLabel: string;
  /** The Lucide icon in the disc above the title, such as a warning or the object at stake. */
  icon: LucideIcon;
  /**
   * Renders the card in place, always open, with no scrim and without taking the focus: `true` as
   * from 768 px, `sheet` as on a phone. Only for documentation previews, where several dialogs show
   * on one page.
   */
  inline?: boolean | 'sheet';
  /** Shows a spinner on the confirm action and blocks every action until it ends. */
  loading?: boolean;
  /** What is running while `loading`, such as "Cancelling the deletion". */
  loadingReason?: string;
  /**
   * Runs when the person keeps things as they are: the cancel action, the close button, Escape or,
   * on a phone, a swipe down on the handle.
   */
  onCancel: () => void;
  /** Runs when the person confirms; the product closes the dialog when the action ends. */
  onConfirm: () => void;
  /** Whether the dialog is shown; the product owns this state. */
  open: boolean;
  /** The question or the fact, in one short sentence, such as "Delete this habit?". */
  title: string;
  /** `destructive` paints the confirm action and the icon disc in the danger roles. */
  tone?: ConfirmDialogTone;
}

const cardClasses =
  'flex flex-col bg-surface-elevated text-fg shadow-lg forced-colors:border forced-colors:border-[CanvasText]';

/**
 * Asks the person to confirm before something that changes their data, built on the Radix alert
 * dialog primitive. It covers the screen with the scrim, keeps the focus inside, starts it on the
 * action that keeps things as they are and closes with its X, Escape or a swipe down on the handle,
 * which count as cancelling; a click on the scrim does nothing. Below 768 px it rises from the
 * bottom edge, as BottomSheet does; from 768 px it is centred. It renders where it is placed, fixed above the page, so put it
 * at the level of the screen.
 */
export function ConfirmDialog({
  alternative,
  cancelLabel,
  children,
  closeLabel,
  confirmIcon,
  confirmLabel,
  icon,
  inline = false,
  loading = false,
  loadingReason,
  onCancel,
  onConfirm,
  open,
  title,
  tone = 'default',
}: ConfirmDialogProps) {
  const destructive = tone === 'destructive';
  const cancelRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();
  const blocked = loading ? { disabled: true as const, disabledReason: loadingReason ?? '' } : {};
  const shape = inline === 'sheet' ? 'sheet' : inline ? 'modal' : undefined;
  const { handle, style } = useSheetHandle({ blocked: loading, inline: shape, onClose: onCancel });

  const heading = (
    <Text as="h2" {...(inline ? { id: titleId } : {})} variant="heading3">
      {title}
    </Text>
  );
  const body = (
    <Text as="p" {...(inline ? { id: descriptionId } : {})} variant="bodySm" tone="muted">
      {children}
    </Text>
  );

  const confirm = loading ? (
    <Button
      variant={destructive ? 'danger' : 'primary'}
      icon={confirmIcon}
      fullWidth
      loading
      loadingReason={loadingReason ?? ''}
    >
      {confirmLabel}
    </Button>
  ) : (
    <Button
      variant={destructive ? 'danger' : 'primary'}
      icon={confirmIcon}
      fullWidth
      onClick={onConfirm}
    >
      {confirmLabel}
    </Button>
  );
  const cancel = (
    <Button ref={cancelRef} variant="ghost" fullWidth onClick={onCancel} {...blocked}>
      {cancelLabel}
    </Button>
  );

  const content = (
    <>
      {handle}
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 grow flex-col gap-2">
          <span
            className={cn(
              'mb-1 flex size-tap items-center justify-center rounded-full',
              destructive ? 'bg-danger-subtle' : 'bg-action-subtle',
            )}
          >
            <Icon icon={icon} size="md" tone={destructive ? 'danger' : 'default'} />
          </span>
          {inline ? heading : <RadixAlertDialog.Title asChild>{heading}</RadixAlertDialog.Title>}
          {inline ? (
            body
          ) : (
            <RadixAlertDialog.Description asChild>{body}</RadixAlertDialog.Description>
          )}
        </div>
        <IconButton
          variant="ghost"
          icon={X}
          aria-label={closeLabel}
          className="-my-3 -me-3"
          onClick={onCancel}
          {...blocked}
        />
      </div>
      {alternative ? (
        // Stacked, the actions read from the top: confirm, the alternative, then keep things as they are.
        <div className="flex flex-col gap-3">
          {confirm}
          <Button
            variant="secondary"
            icon={alternative.icon}
            fullWidth
            onClick={alternative.onSelect}
            {...blocked}
          >
            {alternative.label}
          </Button>
          {cancel}
        </div>
      ) : (
        // Two actions share one row in equal widths, cancel on the left and confirm on the right;
        // labels too long for one row wrap instead of spilling past the card, confirm on top.
        <div data-part="footer" className="flex flex-wrap-reverse gap-3 *:min-w-fit *:flex-[1_1_0]">
          {cancel}
          {confirm}
        </div>
      )}
    </>
  );

  if (inline) {
    return (
      <div
        role="alertdialog"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        data-tone={tone}
        className={cn(
          cardClasses,
          shape === 'sheet' ? cn(sheetCard, 'w-80') : cn(modalCard, 'w-72'),
        )}
      >
        {content}
      </div>
    );
  }

  return (
    <RadixAlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next && !loading) onCancel();
      }}
    >
      <RadixAlertDialog.Overlay
        ref={scrimRef}
        className="fixed inset-0 z-(--mk-z-index-modal) animate-fade-in bg-scrim"
      />
      <RadixAlertDialog.Content
        ref={contentRef}
        data-tone={tone}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          returnFocusRef.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
          cancelRef.current?.focus();
        }}
        // The product opens it from its own control, not a Radix trigger, so the focus goes back there.
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocusRef.current?.focus();
        }}
        onEscapeKeyDown={(event) => {
          if (loading) event.preventDefault();
        }}
        style={style}
        className={cn(
          cardClasses,
          responsiveCard,
          sheetPlace,
          modalPlace,
          'fixed z-(--mk-z-index-modal) md:max-w-(--mk-size-dialog-sm)',
        )}
      >
        {content}
        <SoftExit cardRef={contentRef} scrimRef={scrimRef} />
      </RadixAlertDialog.Content>
    </RadixAlertDialog.Root>
  );
}
