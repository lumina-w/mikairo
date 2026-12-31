import { CircleCheck, CircleSlash, type LucideIcon } from 'lucide-react';
import { cloneElement, type ReactElement, type ReactNode, useState } from 'react';
import { Card } from '@/components/atoms/card/card';
import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { Icon } from '@/components/atoms/icon/icon';
import { ProgressBar, type ProgressBarTone } from '@/components/atoms/progress-bar/progress-bar';
import { StatusPill } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type ObjectiveCardElement = 'div' | 'li';
export type ObjectiveCardHeadingLevel = 2 | 3;

/** The `priority` of an objective, as the API's `ObjectivePriority` sends it; it sets the size. */
export type ObjectiveCardPriority = 'high' | 'low' | 'normal';

/** The `status` of an objective, as the API's `ObjectiveStatus` sends it. */
export type ObjectiveCardStatus = 'achieved' | 'active' | 'dropped' | 'planned';

/** The area the objective belongs to; its colour and icon take the place of a missing image. */
export interface ObjectiveCardArea {
  /** The area colour the product maps, such as `orange`. */
  color: CategoryColor;
  /** The icon of the area. */
  icon: LucideIcon;
  /** The name of the area, such as "Leisure". */
  name: string;
}

export interface ObjectiveCardProps {
  /** What can be done with the card, such as the menu that moves it, at the end of its last line. */
  action?: ReactNode;
  /** The area of the objective. */
  area: ObjectiveCardArea;
  /** `li` inside a list (`ul`) of objectives, `div` elsewhere. */
  as?: ObjectiveCardElement;
  /** Whether it is under its pace while active, as the API's `pace` says; it warns on the bar. */
  behind?: boolean;
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /** The deadline in words, such as "By December", at the start of its last line. */
  deadline?: string;
  /** The pace expected today (`expected_pct`), from 0 to 100, marked on the bar while active. */
  expected: number;
  /** The key figure in words, such as "$600,000 of $2,400,000"; left out for an achievement. */
  figure?: string;
  /** The heading level of the title, from its place in the page; 3 by default. */
  headingLevel?: ObjectiveCardHeadingLevel;
  /** The address of its first image; without one, or if it fails, the area shows instead. */
  image?: string;
  /** The router link or the anchor that opens the objective; it takes the title as its text. */
  link: ReactElement<{ className?: string; children?: string }>;
  /** What comes next in words, such as "Next: 20 books, by March 31", under its progress. */
  next?: string;
  /** The more it matters, the taller its image and, in `high`, the larger its title. */
  priority?: ObjectiveCardPriority;
  /** How far the objective has come (`progress_pct`), from 0 to 100. */
  progress: number;
  /** The progress and the pace in words, such as "25%, expected 11%", shown and read as the bar's value. */
  progressText: string;
  /** The status of the objective. */
  status?: ObjectiveCardStatus;
  /** The status in words, shown once it is achieved or dropped. */
  statusLabel: string;
  /** The title of the objective, as the person wrote it. */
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

const clamp = (value: number) => (Number.isFinite(value) ? Math.min(Math.max(value, 0), 100) : 0);

function toneOf(status: ObjectiveCardStatus, behind: boolean): ProgressBarTone {
  if (status === 'achieved') return 'success';
  return behind ? 'warning' : 'action';
}

/** The image takes the width of the card; its height says how much the objective matters. */
const imageRatios: Record<ObjectiveCardPriority, string> = {
  high: 'aspect-8/5',
  low: 'aspect-4/1',
  normal: 'aspect-9/4',
};

/**
 * One objective of the vision board, led by its image, or by the colour and icon of its area: the
 * area over the image, the title, the key figure, the progress against the pace, what comes next and
 * the deadline.
 * The whole card opens the objective through one link, except its `action`.
 */
export function ObjectiveCard({
  action,
  area,
  as = 'div',
  behind: underPace = false,
  className,
  deadline,
  expected,
  figure,
  headingLevel = 3,
  image,
  link,
  next,
  priority = 'normal',
  progress,
  progressText,
  status = 'active',
  statusLabel,
  title,
}: ObjectiveCardProps) {
  const [failed, setFailed] = useState<string>();
  const behind = status === 'active' && underPace;
  const ended = status === 'achieved' || status === 'dropped';
  return (
    <Card
      as={as}
      padding="sm"
      elevation="raised"
      className={cn(
        'relative list-none overflow-hidden transition-control focus-within:border-action hover:border-action',
        className,
      )}
    >
      <div
        data-status={status}
        data-priority={priority}
        data-behind={behind || undefined}
        className="flex flex-col gap-3"
      >
        <div className="relative -mx-3 -mt-3">
          <span
            aria-hidden="true"
            data-part="image"
            className={cn(
              'grid w-full place-items-center overflow-hidden',
              imageRatios[priority],
              (!image || failed === image) && cn('text-on-category', areaClasses[area.color]),
            )}
          >
            {image && failed !== image ? (
              <img
                src={image}
                alt=""
                loading="lazy"
                draggable={false}
                className="size-full object-cover"
                onError={() => setFailed(image)}
              />
            ) : (
              <Icon icon={area.icon} size="lg" />
            )}
          </span>
          {/* Its own surface keeps the name legible over any photo. */}
          <span
            data-part="area"
            className="absolute start-3 top-3 flex max-w-[calc(100%-2*var(--mk-space-3))] items-center gap-2 rounded-full bg-surface px-3 py-1"
          >
            <CategoryDot color={area.color} />
            <Text as="span" variant="caption" className="truncate">
              {area.name}
            </Text>
          </span>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <Text
            as={headingLevel === 2 ? 'h2' : 'h3'}
            variant={priority === 'high' ? 'heading3' : 'title'}
            className="break-words"
          >
            {cloneElement<{ className?: string; children?: string; draggable?: boolean }>(link, {
              // The link covers the card, so all of it opens the objective. It is not dragged on
              // its own, so a board can drag the whole card.
              draggable: false,
              className:
                'text-fg no-underline after:absolute after:inset-0 after:content-[""] hover:text-fg',
              children: title,
            })}
          </Text>
          {figure && (
            <Text
              as="span"
              variant="bodySm"
              tone="muted"
              className="tabular-nums"
              data-part="figure"
            >
              {figure}
            </Text>
          )}
          <ProgressBar
            label={title}
            value={clamp(progress)}
            max={100}
            pace={status === 'active' ? clamp(expected) : undefined}
            size="sm"
            tone={toneOf(status, behind)}
            valueText={progressText}
            disabled={status === 'dropped'}
          />
          <Text as="span" variant="caption" tone="muted" className="tabular-nums">
            {progressText}
          </Text>
          {next && (
            <Text
              as="span"
              variant="bodySm"
              className="line-clamp-2 break-words tabular-nums"
              data-part="next"
            >
              {next}
            </Text>
          )}
          {(deadline ?? action ?? ended) && (
            <div className="flex min-h-control-md items-center justify-between gap-2">
              <span className="flex min-w-0 flex-wrap items-center gap-2">
                {ended && (
                  <StatusPill
                    icon={status === 'achieved' ? CircleCheck : CircleSlash}
                    tone={status === 'achieved' ? 'success' : 'neutral'}
                  >
                    {statusLabel}
                  </StatusPill>
                )}
                {deadline && (
                  <Text as="span" variant="caption" tone="muted">
                    {deadline}
                  </Text>
                )}
              </span>
              {/* Over the link that covers the card. */}
              {action && <span className="relative z-10 flex-none">{action}</span>}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
