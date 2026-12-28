import * as RadixDialog from '@radix-ui/react-dialog';
import * as RadixTabs from '@radix-ui/react-tabs';
import { Check, ChevronLeft, X } from 'lucide-react';
import { type FormEventHandler, type ReactNode, useEffect, useId, useRef } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Icon } from '@/components/atoms/icon/icon';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { ProgressBar } from '@/components/atoms/progress-bar/progress-bar';
import { Tab } from '@/components/atoms/tab/tab';
import { Text } from '@/components/atoms/text/text';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { stretchedActions } from '@/lib/actions';
import { cn } from '@/lib/cn';

/** A step the person cannot open yet says why in the tooltip of its tab. */
export type StepDialogStepLock =
  | {
      /** Keeps the tab focusable but unselectable; it then needs `disabledReason`. */
      disabled?: false;
      disabledReason?: never;
    }
  | {
      /** Keeps the tab focusable but unselectable; it then needs `disabledReason`. */
      disabled: true;
      /** Why the step is locked, such as "Complete the previous steps first". */
      disabledReason: string;
    };

export type StepDialogStep = StepDialogStepLock & {
  /** Marks a complete step with a check and this text, read after the label, such as "done". */
  doneLabel?: string;
  /** The name of the step on its tab, one or two short words in the product's language. */
  label: string;
  /** The value the dialog reports and shows the step by, unique among the steps. */
  value: string;
};

export interface StepDialogProgress {
  /** The step in words, such as "Step 2 of 5: Title", shown on a phone in place of the tabs. */
  label: string;
  /** The accessible name of the progress bar and of the tab list, such as "Goal steps". */
  name: string;
}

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
  /** Keeps the tabs, the fields and the back button out of reach while the form saves. */
  busy?: boolean;
  /** The fields of the current step: short enough to fit, or split into one more step. */
  children: ReactNode;
  /** Blocks the X and Escape with this reason while it is set, such as "Saving the goal". */
  closeDisabledReason?: string;
  /** The accessible name of the close button, an X with no visible text, such as "Close". */
  closeLabel: string;
  /**
   * Renders the card in place, always open, with no scrim and without taking the focus. Only for
   * documentation previews, where several dialogs show on one page.
   */
  inline?: boolean;
  /** Runs when the person closes it: the X or Escape; the product asks first over unsaved text. */
  onClose: () => void;
  /** Runs with the value of the step whose tab the person picks. */
  onStepChange: (value: string) => void;
  /** Goes on or saves: Enter in a field and the submit action run it. */
  onSubmit: FormEventHandler<HTMLFormElement>;
  /** Whether the dialog is shown; the product owns this state. */
  open: boolean;
  /** Where the person is in the form. */
  progress: StepDialogProgress;
  /** The value of the step shown. */
  step: string;
  /** Every step of the form, in order: up to five fit with their check. */
  steps: readonly StepDialogStep[];
  /** What the dialog creates or edits, such as "New goal"; the dialog's name. */
  title: string;
}

export type StepDialogFieldColumns = 2 | 3;

export interface StepDialogFieldsProps {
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
  2: '@wide:grid-cols-2',
  3: '@wide:grid-cols-3',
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
  children,
  columns = 2,
  keepColumns = false,
}: StepDialogFieldsProps) {
  return (
    <div
      data-part="fields"
      className={cn(
        'grid gap-4',
        keepColumns ? fixedColumns[columns] : cn('grid-cols-1', wideColumns[columns]),
      )}
    >
      {children}
    </div>
  );
}

/**
 * A form split in steps over the current screen, such as creating a goal: a tab per step that the
 * product unlocks as the earlier ones are complete, the fields of the step, and a footer with Back
 * and the primary action. From 768 px it is a centred card of a fixed size, so it never jumps
 * between steps; below it fills the screen and says the step in words over a progress bar. Each
 * step is written to fit: the content scrolls only when the person enlarges the text or an
 * on-screen keyboard takes the room. A click on the scrim does nothing.
 */
export function StepDialog({
  actions,
  back,
  banner,
  busy = false,
  children,
  closeDisabledReason,
  closeLabel,
  inline = false,
  onClose,
  onStepChange,
  onSubmit,
  open,
  progress,
  step,
  steps,
  title,
}: StepDialogProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const shownStep = useRef(step);
  const titleId = useId();
  const position = steps.findIndex((item) => item.value === step) + 1;

  // Next and Back change what is on screen under the focus, so it moves to the new step. A tab the
  // person picked keeps it: the arrow keys go on from there.
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    const panel = panelRef.current;
    if (panel?.ownerDocument.activeElement?.getAttribute('role') !== 'tab')
      panel?.focus({ preventScroll: true });
  }, [step]);

  const heading = (
    <Text as="h2" {...(inline ? { id: titleId } : {})} variant="heading3" className="min-w-0 grow">
      {title}
    </Text>
  );

  const card = (
    <RadixTabs.Root
      value={step}
      onValueChange={onStepChange}
      className="flex h-full flex-col gap-4 bg-surface-elevated p-4 text-fg md:rounded-sheet md:p-6 md:shadow-lg forced-colors:border forced-colors:border-[CanvasText]"
    >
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
      <div data-part="progress" className="flex shrink-0 flex-col gap-2 @wide:hidden">
        {/* The bar reads the same words as its value, so the visible copy is not read twice. */}
        <Text as="span" variant="label" aria-hidden="true">
          {progress.label}
        </Text>
        <ProgressBar
          size="sm"
          label={progress.name}
          valueText={progress.label}
          value={position}
          max={steps.length}
        />
      </div>
      <RadixTabs.List
        aria-label={progress.name}
        inert={busy || undefined}
        className="hidden h-control-md w-full shrink-0 rounded-control bg-surface-sunken p-1 @wide:flex"
      >
        {steps.map((item) => (
          <Tab
            key={item.value}
            value={item.value}
            {...(item.disabled
              ? { disabled: true, disabledReason: item.disabledReason }
              : { disabled: false })}
          >
            <span className="inline-flex items-center gap-1.5">
              {item.label}
              {item.doneLabel && (
                <>
                  <Icon icon={Check} size="sm" tone="success" />
                  <VisuallyHidden>{`, ${item.doneLabel}`}</VisuallyHidden>
                </>
              )}
            </span>
          </Tab>
        ))}
      </RadixTabs.List>
      <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col gap-4">
        <RadixTabs.Content
          ref={panelRef}
          value={step}
          tabIndex={-1}
          data-part="body"
          aria-busy={busy || undefined}
          inert={busy || undefined}
          className="-mx-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain scrollbar-brand px-4 py-1 outline-none md:-mx-6 md:px-6"
        >
          {banner}
          {children}
        </RadixTabs.Content>
        <div
          data-part="footer"
          className="flex shrink-0 justify-between gap-3 *:flex-1 @wide:*:flex-none"
        >
          {back ? (
            <div inert={busy || undefined} className="flex flex-col">
              <Button type="button" variant="secondary" icon={ChevronLeft} onClick={back.onBack}>
                {back.label}
              </Button>
            </div>
          ) : (
            <span aria-hidden="true" className="hidden @wide:block" />
          )}
          <div className={cn('flex flex-col', stretchedActions)}>{actions}</div>
        </div>
      </form>
    </RadixTabs.Root>
  );

  if (inline) {
    return (
      <div
        role="dialog"
        aria-labelledby={titleId}
        className="@container h-(--mk-size-step-dialog-height) w-full max-w-(--mk-size-dialog-xl)"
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
        className="@container fixed inset-0 z-(--mk-z-index-modal) h-dvh w-full animate-dialog-in outline-none md:inset-auto md:top-1/2 md:left-1/2 md:h-[min(var(--mk-size-step-dialog-height),calc(100dvh-2*var(--mk-space-12)))] md:w-[calc(100%-2*var(--mk-space-4))] md:max-w-(--mk-size-dialog-xl) md:-translate-x-1/2 md:-translate-y-1/2"
      >
        {card}
      </RadixDialog.Content>
    </RadixDialog.Root>
  );
}
