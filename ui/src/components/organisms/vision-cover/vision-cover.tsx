import { type ReactNode, useId, useState } from 'react';
import type { CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { ProgressBar } from '@/components/atoms/progress-bar/progress-bar';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type VisionCoverHeadingLevel = 2 | 3;
export type VisionCoverLayout = 'cover' | 'overlay' | 'split';

export interface VisionCoverProps {
  /** The area colour that takes the place of a missing image in `overlay`; `slate` by default. */
  areaColor?: CategoryColor;
  /** What can be done with the cover, such as the Buttons that edit it or add an objective. */
  actions?: ReactNode;
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /** More words about the year, in small text under the phrase. */
  description?: string;
  /** The time the year has left in words, such as "362 days left". */
  detail?: string;
  /** The heading level of the title, from its place in the page; 2 by default. */
  headingLevel?: VisionCoverHeadingLevel;
  /** The address of the cover image; left out, the cover shows only its words. */
  image?: string;
  /**
   * `cover` for the year, its words on a panel over the image; `split` for one objective in a dialog,
   * its words beside the 16 by 9 image from a tablet on; `overlay` for the page of an objective, only
   * the image, with all its words and the bar on a dark gradient that slides up from its foot on hover
   * and focus. They always show where there is no pointer to hover with and without an image.
   */
  layout?: VisionCoverLayout;
  /** The title or the phrase the person wrote for the year, in large text. */
  phrase?: string;
  /** The average progress of the objectives (`progress_pct`), from 0 to 100. */
  progress: number;
  /** Names the bar, such as "Progress of the year". */
  progressLabel: string;
  /** The progress in words, such as "25% of the year achieved", shown and read as the bar's value. */
  progressText: string;
  /** What the cover is, such as "My vision for 2027"; it names the section. */
  title: string;
}

/** Literal class names, so the Tailwind scanner keeps every one of them. */
const areaClasses: Record<CategoryColor, string> = {
  amber: 'bg-category-amber',
  blue: 'bg-category-blue',
  cyan: 'bg-category-cyan',
  fuchsia: 'bg-category-fuchsia',
  green: 'bg-category-green',
  indigo: 'bg-category-indigo',
  lime: 'bg-category-lime',
  orange: 'bg-category-orange',
  rose: 'bg-category-rose',
  slate: 'bg-category-slate',
  teal: 'bg-category-teal',
  violet: 'bg-category-violet',
};

/** Below the edge only while a pointer that can hover is elsewhere and the cover has no focus. */
const revealClasses =
  'transition-transform duration-sheet ease-standard [@media(hover:hover)]:group-[:not(:hover):not(:focus-within)]:translate-y-full';

const clamp = (value: number) => (Number.isFinite(value) ? Math.min(Math.max(value, 0), 100) : 0);

/**
 * The top of the vision board, or of one of its objectives: a large image with the phrase, how much
 * is achieved and how long it has left. The words sit on their own surface, or on a dark gradient in
 * `overlay`, so any photo keeps them legible.
 */
export function VisionCover({
  actions,
  areaColor = 'slate',
  className,
  description,
  detail,
  headingLevel = 2,
  image,
  layout = 'cover',
  phrase,
  progress,
  progressLabel,
  progressText,
  title,
}: VisionCoverProps) {
  const titleId = useId();
  const [failed, setFailed] = useState<string>();
  const shown = image && failed !== image ? image : undefined;
  const split = layout === 'split';
  if (layout === 'overlay')
    return (
      <section
        aria-labelledby={titleId}
        data-layout={layout}
        // The keyboard reveals the words as the pointer does (WCAG 2.1.1).
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        className={cn(
          // Clipped, not hidden: the focus inside the words below the edge must not scroll it.
          'group relative grid overflow-clip rounded-sheet',
          !shown && areaClasses[areaColor],
          className,
        )}
      >
        {shown && (
          <img
            src={shown}
            alt=""
            className="absolute inset-0 size-full object-cover"
            onError={() => setFailed(shown)}
          />
        )}
        {/* It keeps the size of the image; the words share its cell, so a long text makes it taller. */}
        <div
          aria-hidden
          data-part="frame"
          className="col-start-1 row-start-1 aspect-video w-full @tablet:aspect-auto @tablet:min-h-72"
        />
        {/* The dark theme on any page theme: its scrim keeps the words legible over any photo. They
            stand on the gradient from its colour to the scrim; above them it fades out, at least up
            to the middle of the image. */}
        <div
          data-theme="dark"
          data-part="words"
          className={cn(
            'relative col-start-1 row-start-1 flex min-h-1/2 min-w-0 flex-col self-end',
            shown && revealClasses,
          )}
        >
          <div
            aria-hidden
            data-part="fade"
            className="min-h-12 flex-1 bg-linear-to-t from-scrim to-transparent"
          />
          <div className="flex min-w-0 flex-col gap-3 bg-linear-to-t from-bg to-scrim px-inset-card pb-inset-card @tablet:px-6 @tablet:pb-6">
            <div className="flex flex-col gap-1">
              <Text as={headingLevel === 2 ? 'h2' : 'h3'} id={titleId} variant="bodySm">
                {title}
              </Text>
              {phrase && (
                <Text variant="heading3" className="break-words">
                  {phrase}
                </Text>
              )}
              {description && (
                <Text variant="bodySm" className="break-words">
                  {description}
                </Text>
              )}
            </div>
            {detail && (
              <Text variant="label" className="tabular-nums">
                {detail}
              </Text>
            )}
            <ProgressBar
              label={progressLabel}
              value={clamp(progress)}
              max={100}
              valueText={progressText}
            />
            <Text as="span" variant="caption" className="tabular-nums">
              {progressText}
            </Text>
            {actions}
          </div>
        </div>
      </section>
    );
  const picture = shown && (
    <img
      src={shown}
      alt=""
      className={cn(
        'aspect-video w-full object-cover',
        split
          ? '@tablet:ml-6 @tablet:w-1/2 @tablet:shrink-0 @tablet:rounded-control'
          : '@tablet:absolute @tablet:inset-0 @tablet:aspect-auto @tablet:h-full',
      )}
      onError={() => setFailed(shown)}
    />
  );
  return (
    <section
      aria-labelledby={titleId}
      data-layout={layout}
      className={cn(
        'relative flex flex-col overflow-hidden rounded-sheet border border-border bg-surface',
        shown &&
          (split
            ? '@tablet:flex-row @tablet:items-center'
            : '@tablet:min-h-80 @tablet:justify-end'),
        className,
      )}
    >
      {picture}
      <div
        data-part="words"
        className={cn(
          'relative flex min-w-0 flex-col gap-4 bg-surface p-inset-card @tablet:p-6',
          shown &&
            (split
              ? '@tablet:flex-1'
              : '@tablet:m-6 @tablet:w-fit @tablet:max-w-xl @tablet:min-w-96 @tablet:rounded-sheet'),
        )}
      >
        <div className="flex flex-col gap-1">
          <Text as={headingLevel === 2 ? 'h2' : 'h3'} id={titleId} variant="bodySm" tone="muted">
            {title}
          </Text>
          {phrase && (
            <Text variant={split ? 'heading3' : 'heading1'} className="break-words">
              {phrase}
            </Text>
          )}
          {description && (
            <Text variant="bodySm" className="break-words">
              {description}
            </Text>
          )}
          {detail && (
            <Text variant="bodySm" tone="muted" className="tabular-nums">
              {detail}
            </Text>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <ProgressBar
            label={progressLabel}
            value={clamp(progress)}
            max={100}
            valueText={progressText}
          />
          <Text as="span" variant="caption" tone="muted" className="tabular-nums">
            {progressText}
          </Text>
        </div>
        {actions}
      </div>
    </section>
  );
}
