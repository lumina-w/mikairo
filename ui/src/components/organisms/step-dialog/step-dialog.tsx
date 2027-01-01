import * as RadixDialog from '@radix-ui/react-dialog';
import { ChevronLeft, X } from 'lucide-react';
import { type FormEventHandler, type ReactNode, useEffect, useId, useRef } from 'react';
import { Button } from '@/components/atoms/button/button';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Text } from '@/components/atoms/text/text';
import {
  StepProgress,
  type StepProgressPosition,
  stepProgressValue,
} from '@/components/molecules/step-progress/step-progress';
import { stretchedActions } from '@/lib/actions';
import { cn } from '@/lib/cn';
import { useFitParts } from '@/lib/fit-parts';
import { modalPlace, sheetPlace, useSheetHandle } from '@/lib/sheet';
import { SoftChanges, SoftExit, useSoftStep } from '@/lib/soft-changes';

/** Where the person is in the form, such as "Step 2 of 5: Goal". */
export type StepDialogProgress = StepProgressPosition;

export interface StepDialogBack {
  /** The words of the back button, such as "Back". */
  label: string;
  /** Goes to the previous step and keeps what the person filled in. */
  onBack: () => void;
}

export interface StepDialogProps {
  /**
   * The primary action at the end of the footer: a Button "Next" with `type="submit"`, or "Save
   * goal" on the last step, loading while it saves.
   */
  actions: ReactNode;
  /** The secondary back button at the start of the footer; left out on the first step. */
  back?: StepDialogBack;
  /** A Banner above the fields, such as a failed save. */
  banner?: ReactNode;
  /** Keeps the fields and the back button out of reach while the form saves. */
  busy?: boolean;
  /** The fields of the current step: short enough to fit, or split into one more step. */
  children: ReactNode;
  /** Blocks the X and Escape with this reason while it is set, such as "Saving the goal". */
  closeDisabledReason?: string;
  /** The accessible name of the close button, an X with no visible text, such as "Close". */
  closeLabel: string;
  /**
   * Renders the card in place, always open, with no scrim and without taking the focus: `true` as
   * from 768 px, `sheet` as on a phone. Only for documentation previews, where several dialogs show
   * on one page.
   */
  inline?: boolean | 'sheet';
  /** A smaller card, 640 px wide and with a lower limit, for a form whose tallest step fits in it. */
  compact?: boolean;
  /**
   * Runs when the person closes it: the X, Escape or, on a phone, a swipe down on the handle; the
   * product asks first over unsaved text.
   */
  onClose: () => void;
  /** Goes on or saves: Enter in a field and the submit action run it. */
  onSubmit: FormEventHandler<HTMLFormElement>;
  /** Whether the dialog is shown; the product owns this state. */
  open: boolean;
  /** Where the person is in the form. */
  progress: StepDialogProgress;
  /** What the dialog creates or edits, such as "New goal"; the dialog's name. */
  title: string;
}

export type StepDialogFieldColumns = 2 | 3;

export interface StepDialogFieldsProps {
  /** The element of the row: a `ul` when its children are list items, such as SummaryCards. */
  as?: 'div' | 'ul';
  /** The fields of the row, each a short one; a long text takes a row of its own. */
  children: ReactNode;
  /** How many fields share the row on a wide card. */
  columns?: StepDialogFieldColumns;
  /** Keeps the columns on a phone too, for very short fields such as numbers. */
  keepColumns?: boolean;
}

/** The props that disable a control and say why, or none while nothing blocks it. */
function blockedProps(reason: string | undefined) {
  return reason === undefined ? {} : { disabled: true as const, disabledReason: reason };
}

const wideColumns: Record<StepDialogFieldColumns, string> = {
  2: '@regular:grid-cols-2',
  3: '@regular:grid-cols-3',
};
const fixedColumns: Record<StepDialogFieldColumns, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
};

/**
 * A row of short fields of a StepDialog: side by side on the wide card, so no field takes its whole
 * width, and stacked on a phone.
 */
export function StepDialogFields({
  as: Element = 'div',
  children,
  columns = 2,
  keepColumns = false,
}: StepDialogFieldsProps) {
  return (
    <Element
      data-part="fields"
      className={cn(
        'm-0 grid list-none gap-4 p-0',
        keepColumns ? fixedColumns[columns] : cn('grid-cols-1', wideColumns[columns]),
      )}
    >
      {children}
    </Element>
  );
}

/**
 * A form split in steps over the current screen, such as creating a goal: the step in words over a
 * progress bar, the fields of the step, and a footer with Back and the primary action, which the
 * product keeps disabled until the step is complete. The card is as tall as its step, up to a limit,
 * and goes softly to the height of the next one. From 768 px it is centred; below it rises from the
 * bottom edge with a handle, as BottomSheet does, up to 8 px short of the screen. Each step is
 * written to fit: only when the person enlarges the text or an answer is long does the content go
 * in parts, or scroll without a PartsProvider. A click on the scrim does nothing.
 */
export function StepDialog({
  actions,
  back,
  banner,
  busy = false,
  children,
  closeDisabledReason,
  closeLabel,
  compact = false,
  inline = false,
  onClose,
  onSubmit,
  open,
  progress,
  title,
}: StepDialogProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const parts = useFitParts(panelRef, progress.label, contentRef);
  const position = stepProgressValue(progress);
  const shownPosition = useRef(position);
  const titleId = useId();
  useSoftStep(panelRef, position);
  const shape = inline === 'sheet' ? 'sheet' : inline ? 'modal' : undefined;
  const { handle, style } = useSheetHandle({
    blocked: closeDisabledReason !== undefined,
    inline: shape,
    onClose,
  });

  // Next and Back change what is on screen under the focus, so it moves to the new step.
  useEffect(() => {
    if (shownPosition.current === position) return;
    shownPosition.current = position;
    panelRef.current?.focus({ preventScroll: true });
  }, [position]);

  const heading = (
    <Text as="h2" {...(inline ? { id: titleId } : {})} variant="heading3" className="min-w-0 grow">
      {title}
    </Text>
  );

  const card = (
    <div
      className={cn(
        'flex min-h-0 flex-auto flex-col bg-surface-elevated text-fg shadow-lg forced-colors:border forced-colors:border-[CanvasText]',
        // The fields keep the height the padding of a short sheet would take.
        shape === 'modal' ? 'gap-4 rounded-sheet p-6' : 'gap-3 rounded-t-sheet px-5 pb-4',
        !shape && 'md:gap-4 md:rounded-sheet md:p-6',
      )}
    >
      {/* The handle takes the top padding and no gap, for the same reason. */}
      <div
        className={cn('shrink-0', shape === 'modal' ? 'hidden' : '-mb-3', !shape && 'md:hidden')}
      >
        {handle}
      </div>
      <div className="flex shrink-0 items-start gap-3">
        {inline ? heading : <RadixDialog.Title asChild>{heading}</RadixDialog.Title>}
        <IconButton
          variant="ghost"
          icon={X}
          aria-label={closeLabel}
          className="-my-3 -me-3"
          onClick={onClose}
          {...blockedProps(closeDisabledReason)}
        />
      </div>
      <div data-part="progress" className="shrink-0">
        {/* Back is in the footer, so the row keeps no room for a button. */}
        <StepProgress {...progress} className="min-h-0" />
      </div>
      <form
        noValidate
        onSubmit={onSubmit}
        className={cn(
          'flex min-h-0 flex-auto flex-col',
          shape === 'modal' ? 'gap-4' : 'gap-3',
          !shape && 'md:gap-4',
        )}
      >
        <div
          ref={panelRef}
          role="group"
          aria-label={progress.label}
          tabIndex={-1}
          data-part="body"
          aria-busy={busy || undefined}
          inert={busy || undefined}
          className={cn(
            'flex min-h-0 flex-auto flex-col gap-4 overflow-y-auto overscroll-contain scrollbar-brand py-1 outline-none',
            shape === 'modal' ? '-mx-6 px-6' : '-mx-5 px-5',
            !shape && 'md:-mx-6 md:px-6',
          )}
        >
          {banner}
          {children}
        </div>
        {parts}
        <div
          data-part="footer"
          className="flex shrink-0 justify-between gap-3 *:flex-1 @regular:*:flex-none"
        >
          {back ? (
            <div inert={busy || undefined} className="flex flex-col">
              <Button type="button" variant="secondary" icon={ChevronLeft} onClick={back.onBack}>
                {back.label}
              </Button>
            </div>
          ) : (
            <span aria-hidden="true" className="hidden @regular:block" />
          )}
          <div className={cn('flex flex-col', stretchedActions)}>{actions}</div>
        </div>
      </form>
    </div>
  );

  if (inline) {
    return (
      <div
        role="dialog"
        aria-labelledby={titleId}
        className={cn(
          '@container flex w-full flex-col',
          compact
            ? 'max-h-(--mk-size-step-dialog-height-compact) max-w-(--mk-size-dialog-lg)'
            : 'max-h-(--mk-size-step-dialog-height) max-w-(--mk-size-dialog-xl)',
        )}
      >
        {card}
      </div>
    );
  }

  return (
    <RadixDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next && closeDisabledReason === undefined) onClose();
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
        aria-describedby={undefined}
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
          if (closeDisabledReason !== undefined) event.preventDefault();
        }}
        onPointerDownOutside={(event) => event.preventDefault()}
        style={style}
        className={cn(
          sheetPlace,
          modalPlace,
          // The limit is higher than a short sheet's: a step fits without splitting in parts.
          '@container fixed z-(--mk-z-index-modal) flex max-h-[calc(100dvh-var(--mk-space-2))] flex-col outline-none',
          compact
            ? 'md:max-h-[min(var(--mk-size-step-dialog-height-compact),calc(100dvh-2*var(--mk-space-12)))] md:max-w-(--mk-size-dialog-lg)'
            : 'md:max-h-[min(var(--mk-size-step-dialog-height),calc(100dvh-2*var(--mk-space-12)))] md:max-w-(--mk-size-dialog-xl)',
        )}
      >
        {card}
        <SoftChanges bodyRef={panelRef} cardRef={contentRef} />
        <SoftExit cardRef={contentRef} scrimRef={scrimRef} />
      </RadixDialog.Content>
    </RadixDialog.Root>
  );
}
