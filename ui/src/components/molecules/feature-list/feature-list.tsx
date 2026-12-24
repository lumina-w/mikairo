import type { LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Icon, type IconSize } from '@/components/atoms/icon/icon';
import { Text, type TextVariant } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type FeatureListDensity = 'comfortable' | 'compact';
export type FeatureListTone = 'action' | 'info' | 'reward' | 'streak' | 'success';

export interface FeatureListItem {
  /** What the point gives, in one sentence, passed by the product in its language. */
  description: string;
  /** The Lucide icon of the point, imported from `lucide-react` by the product; decorative. */
  icon: LucideIcon;
  /** The point in a few words, such as "Link habits to blocks". */
  title: string;
  /** The colour role of the tile behind the icon; `action` by default. */
  tone?: FeatureListTone;
}

export interface FeatureListProps extends Omit<ComponentProps<'ul'>, 'children' | 'ref'> {
  /** `comfortable` for a screen of its own, `compact` for a card or a dialog; `comfortable` by default. */
  density?: FeatureListDensity;
  /** The points, in the order they are read: two to four of them. */
  items: FeatureListItem[];
  /**
   * Steps to follow in order, such as the install steps on iOS: an `ol` with the number of each
   * step before its tile. `false` by default, a `ul` of points with no order.
   */
  ordered?: boolean;
}

const tones: Record<FeatureListTone, string> = {
  action: 'bg-action-subtle text-action-text',
  info: 'bg-info-subtle text-info-text',
  reward: 'bg-reward-subtle text-reward-text',
  streak: 'bg-streak-subtle text-streak-text',
  success: 'bg-success-subtle text-success-text',
};

const densities: Record<
  FeatureListDensity,
  {
    description: TextVariant;
    icon: IconSize;
    item: string;
    list: string;
    number: string;
    text: string;
    tile: string;
    title: TextVariant;
  }
> = {
  comfortable: {
    description: 'caption',
    icon: 'md',
    item: 'gap-stack',
    list: 'gap-feature-list',
    number: 'h-control-sm',
    text: 'gap-0.5',
    tile: 'size-control-sm',
    title: 'body',
  },
  compact: {
    description: 'caption',
    icon: 'sm',
    item: 'gap-inline',
    list: 'gap-stack',
    number: 'h-(--mk-size-feature-tile-sm)',
    text: '',
    tile: 'size-(--mk-size-feature-tile-sm)',
    title: 'label',
  },
};

/**
 * The value points of a feature, such as what connecting the calendar gives: a list where each
 * point is an icon on a tinted tile, a title and a one-sentence description. The icons are
 * decorative; the words carry each point. `ordered` turns the points into numbered steps.
 */
export function FeatureList({
  className,
  density = 'comfortable',
  items,
  ordered = false,
  ...props
}: FeatureListProps) {
  const look = densities[density];
  const List = ordered ? 'ol' : 'ul';
  return (
    <List
      data-density={density}
      className={cn('m-0 flex list-none flex-col p-0', look.list, className)}
      {...props}
    >
      {items.map(({ description, icon, title, tone = 'action' }, index) => (
        <li key={`${index}-${title}`} className={cn('flex items-start', look.item)}>
          {/* The number is read too, so the order survives where a list style of none drops it. */}
          {ordered && (
            <Text
              as="span"
              variant={look.title}
              tone="muted"
              data-part="number"
              className={cn(
                'flex shrink-0 items-center font-(weight:--mk-font-weight-semibold) tabular-nums',
                look.number,
              )}
            >
              {index + 1}
            </Text>
          )}
          <span
            data-tone={tone}
            className={cn(
              'flex shrink-0 items-center justify-center rounded-control',
              look.tile,
              tones[tone],
            )}
          >
            <Icon icon={icon} size={look.icon} />
          </span>
          <span className={cn('flex min-w-0 flex-col', look.text)}>
            <Text
              as="span"
              variant={look.title}
              className="font-(weight:--mk-font-weight-semibold)"
            >
              {title}
            </Text>
            <Text as="span" variant={look.description} tone="muted">
              {description}
            </Text>
          </span>
        </li>
      ))}
    </List>
  );
}
