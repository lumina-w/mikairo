import {
  CircleCheck,
  CircleSlash,
  CircleX,
  type LucideIcon,
  Target,
  TriangleAlert,
} from 'lucide-react';
import { cloneElement, type ReactElement, type ReactNode, useId, useState } from 'react';
import { Card } from '@/components/atoms/card/card';
import { type CategoryColor, CategoryDot } from '@/components/atoms/category-dot/category-dot';
import { Icon } from '@/components/atoms/icon/icon';
import { ProgressRing } from '@/components/atoms/progress-ring/progress-ring';
import { StatusPill } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type MainObjectiveCardElement = 'div' | 'li';
export type MainObjectiveCardHeadingLevel = 2 | 3;

/** The area of the objective; its colour tints the card and, with its icon, replaces an image. */
export interface MainObjectiveCardArea {
  /** The area colour the product maps, such as `orange`. */
  color: CategoryColor;
  /** The icon of the area. */
  icon: LucideIcon;
  /** The name of the area, such as "Work". */
  name: string;
}

/** A month of the quarter: how far its objectives are, or why it has no figure. */
export interface MainObjectiveCardMonth {
  /** A key unique within the card, such as `2027-01`. */
  key: string;
  /** The short name of the month, such as "Jan". */
  label: string;
  /** From 0 to 100; `null` leaves the bar empty, for a month without objectives or still to come. */
  value: number | null;
  /** The value in words, such as "40%", or why it has none, such as "To come". */
  valueText: string;
}

/** Something to know about the objective, such as its late tasks or how it ended. */
export interface MainObjectiveCardNotice {
  /** The notice in a few words, such as "2 late tasks". */
  label: string;
  /** What it means: `warning` needs a look, `success` and `danger` say how it ended. */
  tone: 'danger' | 'neutral' | 'success' | 'warning';
}

export interface MainObjectiveCardProps {
  /** What can be done with it, such as Record or a menu, at the end of the card. */
  action?: ReactNode;
  /** The area of the objective. */
  area: MainObjectiveCardArea;
  /** `li` inside a list (`ul`) of objectives, `div` elsewhere. */
  as?: MainObjectiveCardElement;
  /** What the card is, in words over the image, such as "Main objective". */
  badge: string;
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /** Why it matters, as the person wrote it; two lines at most. */
  description?: string;
  /** How much should be done today, in words, such as "50% expected today"; left out once it ends. */
  expectedText?: string;
  /** The heading level of the title, from its place in the page; 3 by default. */
  headingLevel?: MainObjectiveCardHeadingLevel;
  /** The image of its objective of the year; without one, or if it fails, the area shows instead. */
  image?: string;
  /** The router link or the anchor that opens the objective; it takes the title as its text. */
  link: ReactElement<{ className?: string; children?: string }>;
  /** The months of the quarter, in order, each one a bar. */
  months: readonly MainObjectiveCardMonth[];
  /** Names the bars, such as "Progress by month". */
  monthsLabel: string;
  /** What to know about it, such as "2 late tasks", each one a pill. */
  notices?: readonly MainObjectiveCardNotice[];
  /** How far it has come, from 0 to 100. */
  progress: number;
  /** The progress in words for the ring, such as "42%". */
  progressText: string;
  /** Whether it was met: the ring turns green. */
  reached?: boolean;
  /** The title of the objective, as the person wrote it. */
  title: string;
  /** The objective of the year it belongs to, in words, such as "For: Open my own shop". */
  yearObjective?: string;
}

/** Literal class names, so the Tailwind scanner keeps every one of them. */
const areaClasses: Record<CategoryColor, { fill: string; tint: string }> = {
  amber: { fill: 'bg-category-amber', tint: 'bg-category-amber/10' },
  blue: { fill: 'bg-category-blue', tint: 'bg-category-blue/10' },
  cyan: { fill: 'bg-category-cyan', tint: 'bg-category-cyan/10' },
  fuchsia: { fill: 'bg-category-fuchsia', tint: 'bg-category-fuchsia/10' },
  green: { fill: 'bg-category-green', tint: 'bg-category-green/10' },
  indigo: { fill: 'bg-category-indigo', tint: 'bg-category-indigo/10' },
  lime: { fill: 'bg-category-lime', tint: 'bg-category-lime/10' },
  orange: { fill: 'bg-category-orange', tint: 'bg-category-orange/10' },
  rose: { fill: 'bg-category-rose', tint: 'bg-category-rose/10' },
  slate: { fill: 'bg-category-slate', tint: 'bg-category-slate/10' },
  teal: { fill: 'bg-category-teal', tint: 'bg-category-teal/10' },
  violet: { fill: 'bg-category-violet', tint: 'bg-category-violet/10' },
};

const noticeIcons: Record<MainObjectiveCardNotice['tone'], LucideIcon> = {
  danger: CircleX,
  neutral: CircleSlash,
  success: CircleCheck,
  warning: TriangleAlert,
};

const clamp = (value: number) => (Number.isFinite(value) ? Math.min(Math.max(value, 0), 100) : 0);

/**
 * One of the main objectives of a quarter, led by the image of its objective of the year, or by the
 * colour and icon of its area, which also tints the card: why it matters, its progress in a ring
 * beside what today expects, and a bar for each month. The whole card opens the objective through
 * one link, except its `action`. Cards in a row share their height.
 */
export function MainObjectiveCard({
  action,
  area,
  as = 'div',
  badge,
  className,
  description,
  expectedText,
  headingLevel = 3,
  image,
  link,
  months,
  monthsLabel,
  notices = [],
  progress,
  progressText,
  reached = false,
  title,
  yearObjective,
}: MainObjectiveCardProps) {
  const [failed, setFailed] = useState<string>();
  const monthsId = useId();
  const colors = areaClasses[area.color];
  return (
    <Card
      as={as}
      padding="sm"
      elevation="raised"
      className={cn(
        'relative flex list-none flex-col overflow-hidden transition-control focus-within:border-action hover:border-action',
        className,
      )}
    >
      {/* The tint lies on the surface of the card, so it is as soft in both themes. */}
      <div data-part="tint" className={cn('-m-3 flex flex-1 flex-col', colors.tint)}>
        <div className="relative">
          <span
            aria-hidden="true"
            data-part="image"
            className={cn(
              'grid aspect-video w-full place-items-center overflow-hidden',
              (!image || failed === image) && cn('text-on-category', colors.fill),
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
          <span data-part="badge" className="absolute end-3 bottom-3 flex">
            <StatusPill icon={Target} tone="info">
              {badge}
            </StatusPill>
          </span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3 p-3">
          <div className="flex min-w-0 flex-col gap-1">
            <Text
              as={headingLevel === 2 ? 'h2' : 'h3'}
              variant="title"
              className="line-clamp-2 break-words"
            >
              {cloneElement<{ className?: string; children?: string; draggable?: boolean }>(link, {
                draggable: false,
                className:
                  'text-fg no-underline after:absolute after:inset-0 after:content-[""] hover:text-fg focus-visible:outline-none focus-visible:after:outline-(length:--mk-border-width-focus) focus-visible:after:-outline-offset-(--mk-offset-focus) focus-visible:after:outline-action focus-visible:after:outline-solid',
                children: title,
              })}
            </Text>
            {description && (
              <Text
                as="p"
                variant="bodySm"
                className="line-clamp-2 break-words"
                data-part="description"
              >
                {description}
              </Text>
            )}
            {yearObjective && (
              <Text as="p" variant="caption" tone="muted" className="break-words">
                {yearObjective}
              </Text>
            )}
          </div>
          {/* What follows sits at the bottom, so it lines up across the cards of a row. */}
          <div className="mt-auto flex min-w-0 items-center gap-3">
            <ProgressRing
              size="sm"
              label={title}
              value={clamp(progress) / 100}
              valueText={progressText}
              tone={reached ? 'success' : 'action'}
            >
              <Text as="span" variant="label" className="tabular-nums" aria-hidden="true">
                {progressText}
              </Text>
            </ProgressRing>
            <div className="flex min-w-0 flex-col items-start gap-2">
              {expectedText && (
                <Text as="span" variant="bodySm" className="tabular-nums" data-part="expected">
                  {expectedText}
                </Text>
              )}
              {notices.map(({ label, tone }) => (
                <StatusPill key={label} icon={noticeIcons[tone]} tone={tone}>
                  {label}
                </StatusPill>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Text as="span" variant="caption" tone="muted" id={monthsId}>
              {monthsLabel}
            </Text>
            <ul aria-labelledby={monthsId} className="m-0 flex list-none gap-3 p-0">
              {months.map(({ key, label, value, valueText }) => (
                <li
                  key={key}
                  data-part="month"
                  className="flex min-w-0 flex-1 basis-0 flex-col gap-1 text-center"
                >
                  <span
                    aria-hidden="true"
                    className="flex h-12 items-end overflow-hidden rounded-sm bg-track"
                  >
                    {value !== null && (
                      <span
                        data-part="bar"
                        className={cn('w-full', reached ? 'bg-success' : 'bg-action')}
                        style={{ height: `${clamp(value)}%` }}
                      />
                    )}
                  </span>
                  <Text as="span" variant="caption">
                    {label}
                  </Text>{' '}
                  <Text as="span" variant="caption" tone="muted" className="tabular-nums">
                    {valueText}
                  </Text>
                </li>
              ))}
            </ul>
          </div>
          {/* Over the link that covers the card. */}
          {action && (
            <div data-part="action" className="relative z-10 self-end">
              {action}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

export interface MainObjectiveCardsProps {
  /** The id of the title of the section, which names the list. */
  'aria-labelledby': string;
  /** The cards, each one with `as="li"`. */
  children: ReactNode;
}

/**
 * The main objectives of a quarter side by side: three columns from 768 px of the space it has, two
 * from 480 px and one below, so a card never gets too narrow for its ring and its months.
 */
export function MainObjectiveCards({
  'aria-labelledby': labelledBy,
  children,
}: MainObjectiveCardsProps) {
  return (
    <div className="@container min-w-0">
      <ul
        aria-labelledby={labelledBy}
        className="m-0 grid list-none grid-cols-1 gap-4 p-0 @regular:grid-cols-2 @tablet:grid-cols-3"
      >
        {children}
      </ul>
    </div>
  );
}
