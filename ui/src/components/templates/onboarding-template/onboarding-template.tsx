import { ChevronLeft } from 'lucide-react';
import type { FormEventHandler, ReactNode } from 'react';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { ProgressBar } from '@/components/atoms/progress-bar/progress-bar';
import { Text } from '@/components/atoms/text/text';
import { AuthShell, yieldToBanner } from '@/components/templates/auth-template/auth-shell';
import { stretchedActions } from '@/lib/actions';
import { cn } from '@/lib/cn';

export interface OnboardingSubStep {
  /** The current part of the step, from 1. */
  current: number;
  /** The part in words, shown after the step and read with it, such as "Part 2 of 5". */
  label: string;
  /** The number of parts of the step; greater than 1. */
  total: number;
}

export interface OnboardingProgress {
  /** The step in words, shown above the bar and read as its value, such as "Step 4 of 12". */
  label: string;
  /** The accessible name of the bar, such as "Onboarding progress". */
  name: string;
  /** The current step, from 1. */
  step: number;
  /**
   * The part of a step split in several screens, such as the first habit (area, name and unit,
   * minimum and target, frequency, horizon): the bar advances inside the step and the part is
   * shown after the step's words.
   */
  subStep?: OnboardingSubStep;
  /** The number of steps of the journey; greater than 0. */
  total: number;
}

/** How far the journey is, in steps: a step split in parts advances by a fraction for each part. */
export function onboardingProgressValue({ step, subStep }: OnboardingProgress): number {
  if (!subStep || subStep.total <= 1) return step;
  const part = Math.min(subStep.total, Math.max(1, subStep.current));
  return step - 1 + part / subStep.total;
}

export interface OnboardingBack {
  /** The accessible name of the back button, such as "Back". */
  label: string;
  /** Goes to the previous step, where the person can change the answer. */
  onBack: () => void;
}

export interface OnboardingTemplateProps {
  /**
   * The footer action of the step: a full-width primary Button, such as "Continue", with
   * `type="submit"` when the step passes `onSubmit`, then an optional secondary one, such as "Skip".
   */
  actions: ReactNode;
  /** The back button before the progress; left out on the first step. */
  back?: OnboardingBack;
  /** A Banner at the top of the column, such as a failed save with its retry. */
  banner?: ReactNode;
  /** The question's controls, such as a RadioCardGroup, a ScaleField or the fields of a form. */
  children: ReactNode;
  /** Extra classes for the page, such as a height for documentation previews. */
  className?: string;
  /** The text of the browser tab, such as "Your goal · Mi Kairo"; the product composes it. */
  documentTitle?: string;
  /** The id of the `main` landmark, the target of the product's skip link, such as "main". */
  mainId?: string;
  /**
   * Wraps the controls and the actions in one `form` with native validation off, so Enter and the
   * submit button continue. Left out, the product handles the actions itself.
   */
  onSubmit?: FormEventHandler<HTMLFormElement>;
  /** The product name beside the logo, from the product's settings, never written in a screen. */
  productName: string;
  /** Where the person is in the journey. */
  progress: OnboardingProgress;
  /** One sentence under the question that says why it is asked. */
  subtitle?: string;
  /** The line of the brand panel on wide screens, passed by the product in its language. */
  tagline: string;
  /** The question of the step, the page's only `h1`, such as "What do you want to do?". */
  title: string;
}

/**
 * The page of each onboarding step: one question per screen with the back button, the progress
 * of the journey, the question as the page heading, its controls and the footer action. It has the
 * frame of AuthTemplate: one column on a phone, a centred 400 px column from 768 px and the brand
 * panel beside it from 1024 px. The whole page is the `main` landmark.
 */
export function OnboardingTemplate({
  actions,
  back,
  banner,
  children,
  className,
  documentTitle,
  mainId,
  onSubmit,
  productName,
  progress,
  subtitle,
  tagline,
  title,
}: OnboardingTemplateProps) {
  const words = progress.subStep ? `${progress.label} · ${progress.subStep.label}` : progress.label;
  const body = (
    <>
      <div data-slot="content" className="flex flex-col gap-4 @tablet:gap-5">
        {children}
      </div>
      <div data-slot="actions" className={cn('flex flex-col gap-3', stretchedActions)}>
        {actions}
      </div>
    </>
  );
  return (
    <AuthShell
      banner={banner}
      className={className}
      mainId={mainId}
      productName={productName}
      tagline={tagline}
    >
      {documentTitle && <title>{documentTitle}</title>}
      <div data-slot="progress" className="flex min-h-tap items-center gap-2">
        {back && (
          <IconButton
            variant="ghost"
            icon={ChevronLeft}
            aria-label={back.label}
            onClick={back.onBack}
            className="-ml-3"
          />
        )}
        <div className="flex flex-1 flex-col gap-2">
          {/* The bar reads the same words as its value, so the visible copy is not read twice. */}
          <Text as="span" variant="caption" tone="muted" aria-hidden="true">
            {words}
          </Text>
          <ProgressBar
            size="sm"
            label={progress.name}
            valueText={words}
            value={onboardingProgressValue(progress)}
            max={progress.total}
          />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Text as="h1" variant="heading1">
          {title}
        </Text>
        {subtitle && (
          <Text as="p" variant="body" tone="muted" className={yieldToBanner}>
            {subtitle}
          </Text>
        )}
      </div>
      {onSubmit ? (
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5 @tablet:gap-6">
          {body}
        </form>
      ) : (
        body
      )}
    </AuthShell>
  );
}
