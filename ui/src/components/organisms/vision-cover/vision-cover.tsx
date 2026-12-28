import { type ReactNode, useId, useState } from 'react';
import { ProgressBar } from '@/components/atoms/progress-bar/progress-bar';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type VisionCoverHeadingLevel = 2 | 3;
export type VisionCoverLayout = 'cover' | 'split';

export interface VisionCoverProps {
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
   * `cover` for the year, its words on a panel over the image; `split` for one objective, its words
   * beside the image from a tablet on.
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

const clamp = (value: number) => (Number.isFinite(value) ? Math.min(Math.max(value, 0), 100) : 0);

/**
 * The top of the vision board, or of one of its objectives: a large image with the phrase, how much
 * is achieved and how long it has left. The words sit on their own surface, so any photo keeps them
 * legible.
 */
export function VisionCover({
  actions,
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
