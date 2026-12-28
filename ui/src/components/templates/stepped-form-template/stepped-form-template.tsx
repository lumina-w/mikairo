import { ChevronLeft, X } from 'lucide-react';
import type { FormEventHandler, ReactNode } from 'react';
import { Button } from '@/components/atoms/button/button';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { ProgressBar } from '@/components/atoms/progress-bar/progress-bar';
import { Text } from '@/components/atoms/text/text';
import { stretchedActions } from '@/lib/actions';
import { cn } from '@/lib/cn';

export interface SteppedFormProgress {
  /** The step in words, shown above the bar and read as its value, such as "Step 2 of 7". */
  label: string;
  /** The accessible name of the bar, such as "Create a habit". */
  name: string;
  /** The current step, from 1. */
  step: number;
  /** The number of steps of the form; greater than 0. */
  total: number;
}

export interface SteppedFormBack {
  /** The words of the back button, such as "Back". */
  label: string;
  /** Goes to the previous step and keeps what the person filled in. */
  onBack: () => void;
}

export interface SteppedFormClose {
  /** The accessible name of the close button, such as "Close the form". */
  label: string;
  /** Leaves the form, where the product asks first when something was filled in. */
  onClose: () => void;
}

export interface SteppedFormTemplateProps {
  /**
   * The primary action of the step at the end of the footer: a Button "Next" with `type="submit"`,
   * or "Create habit" on the last step, loading while it saves.
   */
  actions: ReactNode;
  /** The secondary back button at the start of the footer; left out on the first step. */
  back?: SteppedFormBack;
  /** A Banner above the fields, such as the offline notice or a failed save with its retry. */
  banner?: ReactNode;
  /**
   * Keeps the fields and the back button out of reach and marks the fields busy while the form
   * saves; the primary action shows its own loading state.
   */
  busy?: boolean;
  /** The fields of the step, such as a TreePicker and a LabelPicker. */
  children: ReactNode;
  /** Extra classes for layout, such as a height for documentation previews. */
  className?: string;
  /** The close button before the progress, which leaves the form. */
  close: SteppedFormClose;
  /** The text of the browser tab, such as "New habit · Mi Kairo"; the product composes it. */
  documentTitle?: string;
  /** Checks the step and goes on: Enter in a field and the submit action run it. */
  onSubmit: FormEventHandler<HTMLFormElement>;
  /** Where the person is in the form. */
  progress: SteppedFormProgress;
  /** One sentence under the step's title that says what it asks. */
  subtitle?: string;
  /** The title of the step, the page's only `h1`, such as "Place your habit". */
  title: string;
}

/**
 * The page of a form split in steps, such as creating a habit: a close button and the progress
 * of the form, the step's title as the page heading, its fields, and a footer with Back and the
 * primary action. It is a full-screen page, as high as the window and without the AppShell's bars,
 * in a column up to 640 px wide: the document never scrolls, only the step between the progress and
 * the footer when it cannot fit. The fields and the footer are one `form` with native validation
 * off, so Enter and the action go on.
 */
export function SteppedFormTemplate({
  actions,
  back,
  banner,
  busy = false,
  children,
  className,
  close,
  documentTitle,
  onSubmit,
  progress,
  subtitle,
  title,
}: SteppedFormTemplateProps) {
  return (
    <div
      className={cn(
        '@container mx-auto flex h-dvh w-full max-w-(--mk-container-form) flex-col gap-6 overflow-hidden px-4 pt-2 pb-4 md:px-6',
        className,
      )}
    >
      {documentTitle && <title>{documentTitle}</title>}
      <div data-slot="progress" className="flex min-h-tap shrink-0 items-center gap-2">
        <IconButton
          variant="ghost"
          icon={X}
          aria-label={close.label}
          onClick={close.onClose}
          className="-ms-3 shrink-0"
        />
        <div className="flex flex-1 flex-col gap-2">
          {/* The bar is named by the same words, so the visible copy is not read twice. */}
          <Text as="span" variant="caption" tone="muted" aria-hidden="true">
            {progress.label}
          </Text>
          <ProgressBar
            size="sm"
            label={progress.name}
            valueText={progress.label}
            value={progress.step}
            max={progress.total}
          />
        </div>
      </div>
      <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col gap-8">
        {/* The page never scrolls: the progress and the actions stay put, and only this part
            scrolls, with the thin brand scrollbar, when the step cannot fit, such as at 200 percent
            zoom. */}
        <div
          data-slot="scroll"
          className="-mx-1 flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain scrollbar-brand px-1"
        >
          <div className="flex flex-col gap-2">
            <Text as="h1" variant="heading1">
              {title}
            </Text>
            {subtitle && (
              <Text as="p" variant="body" tone="muted">
                {subtitle}
              </Text>
            )}
          </div>
          {banner}
          <div
            data-slot="content"
            aria-busy={busy || undefined}
            inert={busy || undefined}
            className="flex flex-col gap-6"
          >
            {children}
          </div>
        </div>
        <div
          data-slot="actions"
          className="flex shrink-0 flex-col-reverse gap-3 border-t border-border pt-4 @regular:flex-row @regular:items-center @regular:justify-between"
        >
          {back ? (
            <div inert={busy || undefined} className="flex flex-col">
              <Button
                type="button"
                variant="secondary"
                icon={ChevronLeft}
                onClick={back.onBack}
                fullWidth
                className="@regular:w-auto"
              >
                {back.label}
              </Button>
            </div>
          ) : (
            <span aria-hidden="true" className="hidden @regular:block" />
          )}
          <div className={cn('flex flex-col gap-3 @regular:flex-row', stretchedActions)}>
            {actions}
          </div>
        </div>
      </form>
    </div>
  );
}
