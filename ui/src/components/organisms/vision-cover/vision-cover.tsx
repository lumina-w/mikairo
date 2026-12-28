import { type ReactNode, useId, useState } from 'react';
import { Card } from '@/components/atoms/card/card';
import { ProgressBar } from '@/components/atoms/progress-bar/progress-bar';
import { Text } from '@/components/atoms/text/text';

export type VisionCoverHeadingLevel = 2 | 3;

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
 * The top of the vision board: the image and the phrase of the year, how much of it is achieved and
 * how long it has left. The words sit under the image, never over it, so any photo keeps them legible.
 */
export function VisionCover({
  actions,
  className,
  detail,
  headingLevel = 2,
  image,
  phrase,
  progress,
  progressLabel,
  progressText,
  title,
}: VisionCoverProps) {
  const titleId = useId();
  const [failed, setFailed] = useState<string>();
  return (
    <Card as="section" aria-labelledby={titleId} className={className}>
      <div className="flex flex-col gap-4">
        {image && failed !== image && (
          <img
            src={image}
            alt=""
            className="aspect-video w-full rounded-control object-cover @tablet:aspect-3/1"
            onError={() => setFailed(image)}
          />
        )}
        <div className="flex flex-col gap-1">
          <Text as={headingLevel === 2 ? 'h2' : 'h3'} id={titleId} variant="eyebrow" tone="muted">
            {title}
          </Text>
          {phrase && (
            <Text variant="heading1" className="break-words">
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
    </Card>
  );
}
