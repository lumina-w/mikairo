import { CircleCheck, CircleSlash, type LucideIcon } from 'lucide-react';
import { cloneElement, type ReactElement, useState } from 'react';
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
export type ObjectiveCardStatus = 'achieved' | 'active' | 'dropped';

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
  /** The area of the objective. */
  area: ObjectiveCardArea;
  /** `li` inside a list (`ul`) of objectives, `div` elsewhere. */
  as?: ObjectiveCardElement;
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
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
  /** `high` takes the whole row, `normal` one column, and `low` one column with a small image. */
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

/**
 * One objective of the vision board: its image, or the colour and icon of its area, its title, its
 * key figure and its progress against the pace. The whole card opens the objective through one link.
 */
export function ObjectiveCard({
  area,
  as = 'div',
  className,
  expected,
  figure,
  headingLevel = 3,
  image,
  link,
  priority = 'normal',
  progress,
  progressText,
  status = 'active',
  statusLabel,
  title,
}: ObjectiveCardProps) {
  const [failed, setFailed] = useState<string>();
  const behind = status === 'active' && progress < expected;
  const low = priority === 'low';
  const frame = low
    ? 'size-(--mk-size-control-lg) flex-none rounded-control'
    : cn('w-full', priority === 'high' ? 'aspect-video @tablet:aspect-3/1' : 'aspect-video');
  return (
    <Card
      as={as}
      padding="sm"
      className={cn(
        'relative list-none overflow-hidden transition-control focus-within:border-action hover:border-action',
        priority === 'high' && '@tablet:col-span-full',
        className,
      )}
    >
      <div
        data-status={status}
        data-priority={priority}
        data-behind={behind || undefined}
        className={cn('flex gap-3', !low && 'flex-col')}
      >
        <span
          aria-hidden="true"
          data-part="image"
          className={cn(
            'grid place-items-center overflow-hidden',
            !low && 'rounded-control',
            frame,
            (!image || failed === image) && cn('text-on-category', areaClasses[area.color]),
          )}
        >
          {image && failed !== image ? (
            <img
              src={image}
              alt=""
              loading="lazy"
              className="size-full object-cover"
              onError={() => setFailed(image)}
            />
          ) : (
            <Icon icon={area.icon} size={low ? 'md' : 'lg'} />
          )}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex items-start justify-between gap-stack">
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="flex items-center gap-2">
                <CategoryDot color={area.color} />
                <Text as="span" variant="caption" tone="muted">
                  {area.name}
                </Text>
              </span>
              <Text
                as={headingLevel === 2 ? 'h2' : 'h3'}
                variant={priority === 'high' ? 'heading2' : 'title'}
                className="break-words"
              >
                {cloneElement(link, {
                  // The link covers the card, so all of it opens the objective.
                  className:
                    'text-fg no-underline after:absolute after:inset-0 after:content-[""] hover:text-fg',
                  children: title,
                })}
              </Text>
            </div>
            {status !== 'active' && (
              <StatusPill
                icon={status === 'achieved' ? CircleCheck : CircleSlash}
                tone={status === 'achieved' ? 'success' : 'neutral'}
              >
                {statusLabel}
              </StatusPill>
            )}
          </div>
          {figure && (
            <Text as="span" variant="bodySm" className="tabular-nums" data-part="figure">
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
        </div>
      </div>
    </Card>
  );
}
