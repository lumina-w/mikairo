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
  /** The time the year has left in words, such as "362 days left". */
  detail?: string;
  /** The heading level of the title, from its place in the page; 2 by default. */
  headingLevel?: VisionCoverHeadingLevel;
  /** The address of the cover image; left out, the cover shows only its words. */
  image?: string;
  /**
   * `cover` for the year, its words on a panel over the image; `split` for one objective in a dialog,
   * its words beside the image from a tablet on; `overlay` for the page of an objective, its words on
   * a dark gradient over the image, with the title and the phrase shown on hover and focus, and always
   * where there is no pointer to hover with.
   */
  layout?: VisionCoverLayout;
  /** The phrase the person wrote for the year. */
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

/** Hidden only while a pointer that can hover is elsewhere and the cover has no focus. */
const revealClasses =
  '[@media(hover:hover)]:group-[:not(:hover):not(:focus-within)]:grid-rows-[0fr] [@media(hover:hover)]:group-[:not(:hover):not(:focus-within)]:opacity-0';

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
        // The keyboard reveals the phrase as the pointer does (WCAG 2.1.1).
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={phrase ? 0 : undefined}
        className={cn(
          'group relative flex min-h-80 flex-col justify-end overflow-hidden rounded-sheet @tablet:min-h-96',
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
        {/* The dark theme on any page theme: its scrim keeps the words legible over any photo. */}
        <div
          data-theme="dark"
          data-part="words"
          className="relative flex min-w-0 flex-col gap-3 bg-[linear-gradient(to_top,var(--mk-color-bg),var(--mk-color-scrim)_calc(100%-var(--mk-space-12)),transparent)] px-inset-card pt-12 pb-inset-card @tablet:px-6 @tablet:pb-6"
        >
          <div
            data-part="reveal"
            className={cn(
              'grid grid-rows-[1fr] transition-[grid-template-rows,opacity] duration-base ease-standard',
              revealClasses,
            )}
          >
            <div className="flex min-h-0 flex-col gap-1 overflow-hidden">
              <Text as={headingLevel === 2 ? 'h2' : 'h3'} id={titleId} variant="bodySm">
                {title}
              </Text>
              {phrase && (
                <Text variant="heading3" className="break-words">
                  {phrase}
                </Text>
              )}
            </div>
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
      </section>
    );
  const picture = shown && (
    <img
      src={shown}
      alt=""
      className={cn(
        'w-full object-cover',
        split
          ? 'aspect-video @tablet:aspect-auto @tablet:h-full @tablet:min-h-72 @tablet:w-1/2'
          : 'aspect-video @tablet:absolute @tablet:inset-0 @tablet:aspect-auto @tablet:h-full',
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
        shown && (split ? '@tablet:flex-row' : '@tablet:min-h-80 @tablet:justify-end'),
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
              ? '@tablet:flex-1 @tablet:justify-center'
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
