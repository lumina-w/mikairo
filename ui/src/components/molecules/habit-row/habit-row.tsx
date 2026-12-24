import { Slot } from '@radix-ui/react-slot';
import { Archive, ChevronRight, TrendingDown, TrendingUp } from 'lucide-react';
import { Children, cloneElement, isValidElement, type ReactElement } from 'react';
import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { Icon } from '@/components/atoms/icon/icon';
import { StatusPill } from '@/components/atoms/status-pill/status-pill';
import { StreakFlame, type StreakFlameUnit } from '@/components/atoms/streak-flame/streak-flame';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

/** The `kind` of a habit, from its subcategory's polarity: one to build or one to quit. */
export type HabitRowKind = 'build' | 'quit';

/** Where the row leads: an address, or a router link the row renders as. */
export type HabitRowLinkProps =
  | {
      asChild?: false;
      children?: never;
      /** The address of the habit's detail, such as "/habits/3f2c…". */
      href: string;
    }
  | {
      /** Renders its only child, such as a router's `Link` with its `to`, as the row. */
      asChild: true;
      /** The router link the row renders as, with its `to` and no content. */
      children: ReactElement;
      href?: never;
    };

/** The current streak of the habit (`streaks`), drawn as a StreakFlame. */
export interface HabitRowStreak {
  /** The current streak, in `unit`. */
  count: number;
  /** The accessible name of the streak, such as "14 day streak". */
  label: string;
  /** What the streak counts, from the habit's frequency; `days` by default. */
  unit?: StreakFlameUnit;
}

/** An archived habit says so in a pill. */
export type HabitRowArchivedProps =
  | {
      /** The habit is archived (`status` `archived`): frozen, out of Today. */
      archived?: false;
      /** Says the habit is archived, such as "Archived". Required with it. */
      archivedLabel?: never;
    }
  | {
      archived: true;
      archivedLabel: string;
    };

export type HabitRowProps = HabitRowLinkProps &
  HabitRowArchivedProps & {
    /** `li` inside a list (`ul`) of habits, `div` elsewhere. */
    as?: 'div' | 'li';
    /** Extra classes for layout, such as a margin; never to restyle the component. */
    className?: string;
    /** The colour of the habit's category, drawn as a dot before the title. */
    color: CategoryColor;
    /**
     * A second line under the title, formatted by the product, such as "Water · 2 L a day ·
     * Daily": the subcategory, the rule and the frequency.
     */
    description?: string;
    /** Draws a `border` line above the row unless it is the first child of its container. */
    divider?: boolean;
    /** Whether the habit is one to build or one to quit; it sets the kind pill. */
    kind: HabitRowKind;
    /** The kind in words, such as "Build" or "Quit". */
    kindLabel: string;
    /** The BCP 47 locale the streak number is formatted in, such as `es-CO`. */
    locale?: string;
    /**
     * The current streak; an archived habit keeps its frozen streak, which neither grows nor breaks
     * (R8). Left out only for a habit with no streak yet.
     */
    streak?: HabitRowStreak;
    /** The name of the habit, such as "Drink water". */
    title: string;
  };

const kindStyles = {
  build: { icon: TrendingUp, tone: 'success' },
  quit: { icon: TrendingDown, tone: 'warning' },
} as const;

/**
 * One habit in the habits list: the dot of its category, the title and a line of its rule, its
 * kind, an archived pill when it is archived, its current streak (frozen while archived) and a chevron. The whole row is
 * the link to the habit's detail.
 */
export function HabitRow(props: HabitRowProps) {
  const {
    as: Root = 'div',
    className,
    color,
    description,
    divider = false,
    kind,
    kindLabel,
    locale,
    streak,
    title,
  } = props;

  const content = (
    <>
      <span className="flex h-(--mk-text-style-label-line-height) shrink-0 items-center self-start">
        <CategoryDot color={color} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex min-w-0 flex-col gap-0.5">
          <Text as="span" variant="label" className="break-words">
            {title}
          </Text>
          {description && (
            <Text as="span" variant="caption" tone="muted">
              {description}
            </Text>
          )}
        </span>
        <span className="flex flex-wrap items-center gap-1">
          <StatusPill icon={kindStyles[kind].icon} tone={kindStyles[kind].tone}>
            {kindLabel}
          </StatusPill>
          {props.archived && <StatusPill icon={Archive}>{props.archivedLabel}</StatusPill>}
        </span>
      </span>
      {streak && (
        <StreakFlame count={streak.count} label={streak.label} locale={locale} unit={streak.unit} />
      )}
      <Icon icon={ChevronRight} tone="subtle" className="shrink-0 rtl:-scale-x-100" />
    </>
  );

  const rowClasses =
    'flex w-full min-h-tap items-center gap-stack px-inset-control py-3 cursor-pointer text-start text-fg no-underline transition-control hover:bg-surface-sunken hover:text-fg focus-visible:outline-offset-[calc(var(--mk-border-width-focus)*-1)]';

  let row;
  if (props.asChild) {
    const child = Children.only(props.children);
    row = (
      <Slot className={rowClasses}>
        {isValidElement(child) ? cloneElement(child, undefined, content) : child}
      </Slot>
    );
  } else {
    row = (
      <a href={props.href} className={rowClasses}>
        {content}
      </a>
    );
  }

  return (
    <Root
      data-slot="habit-row"
      data-kind={kind}
      data-archived={props.archived ? '' : undefined}
      className={cn('flex list-none', divider && 'border-border not-first:border-t', className)}
    >
      {row}
    </Root>
  );
}
