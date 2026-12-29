import { ChevronDown } from 'lucide-react';
import { type ReactElement, type ReactNode, useId, useState } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { Stack, type StackColumns, type StackGap } from '@/components/atoms/stack/stack';
import { Text } from '@/components/atoms/text/text';
import { Breadcrumb } from '@/components/molecules/breadcrumb/breadcrumb';
import { cn } from '@/lib/cn';

/** Items that go together inside the section. */
export interface CollapsibleSectionGroup {
  /** The list items of the group, in order: each one an `li` with its `key`. */
  items: readonly ReactElement[];
  /** A key unique within the section. */
  key: string;
  /** The steps of its heading, from the widest, such as area and category; none without it. */
  path?: readonly string[];
}

export interface CollapsibleSectionProps {
  /** A control of the whole section beside the title, such as its Filter button. */
  action?: ReactNode;
  /**
   * The columns of the items: `2` lays two on a desktop screen (1024 px) or from 768 px of the
   * space it has, where groups of one item sit side by side and a longer group takes the whole
   * width. One by default.
   */
  columns?: StackColumns;
  /** What shows in place of the items when there are none, such as after filtering. */
  empty?: ReactNode;
  /** The space between two items. */
  gap?: StackGap;
  /** The items in groups; a single group without a `path` is a plain list. */
  groups: readonly CollapsibleSectionGroup[];
  /** The text of the button that hides the rest again, such as "Show less". */
  lessLabel: string;
  /**
   * How many items always show, counted across the groups. The button shows only when there are
   * more; left out, everything shows.
   */
  limit?: number;
  /** The text of the button that shows the rest, from how many it hides, such as "Show 3 more". */
  moreLabel: (hidden: number) => string;
  /** Runs with the new state when the person shows or hides the rest; pair it with `open`. */
  onOpenChange?: (open: boolean) => void;
  /** Whether every item shows, when the product owns the state. */
  open?: boolean;
  /** How far the section is, after the title, such as "2 of 7". */
  progress?: string;
  /** What the section holds, such as "Tasks"; an `h2`. */
  title: string;
}

/** The first `limit` items across the groups, without the groups left empty. */
function firstItems(groups: readonly CollapsibleSectionGroup[], limit: number) {
  let left = limit;
  return groups.flatMap((group) => {
    const items = group.items.slice(0, left);
    left -= items.length;
    return items.length > 0 ? [{ ...group, items }] : [];
  });
}

/**
 * A titled section of a long page that shows its first items and keeps the rest behind a button at
 * its end, which opens them in place like an accordion. Its items can come in groups, each under
 * its trail; the limit counts items, not groups. Used by every section of Today.
 */
export function CollapsibleSection({
  action,
  columns = 1,
  empty,
  gap = 3,
  groups,
  lessLabel,
  limit,
  moreLabel,
  onOpenChange,
  open,
  progress,
  title,
}: CollapsibleSectionProps) {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const bodyId = `${baseId}-body`;
  const [ownOpen, setOwnOpen] = useState(false);
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);
  const collapsible = limit !== undefined && total > limit;
  const expanded = open ?? ownOpen;
  const shown = collapsible && !expanded ? firstItems(groups, limit) : groups;

  return (
    <section aria-labelledby={titleId} className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <Text as="h2" id={titleId} variant="heading2">
          {title}
          {progress && ' '}
          {progress && (
            <Text as="span" variant="body" tone="muted" className="tabular-nums">
              {`· ${progress}`}
            </Text>
          )}
        </Text>
        {action}
      </div>
      <div id={bodyId} className="@container min-w-0">
        {total === 0 && empty}
        <div
          className={cn(
            'grid min-w-0 grid-cols-1 items-start gap-x-3 gap-y-5',
            columns === 2 && 'lg:grid-cols-2 @tablet:grid-cols-2',
          )}
        >
          {shown
            .filter((group) => group.items.length > 0)
            .map((group) => {
              const headingId = group.path?.length ? `${baseId}-${group.key}` : undefined;
              return (
                <div
                  key={group.key}
                  data-part="group"
                  className={cn(
                    'flex min-w-0 flex-col gap-2',
                    columns === 2 && group.items.length > 1 && 'lg:col-span-2 @tablet:col-span-2',
                  )}
                >
                  {group.path && headingId && (
                    <Breadcrumb
                      headingLevel={3}
                      id={headingId}
                      items={group.path.map((label) => ({ label }))}
                    />
                  )}
                  <Stack
                    as="ul"
                    // In two columns each item keeps its own height, not that of its neighbour.
                    align={columns === 2 ? 'start' : 'stretch'}
                    columns={columns}
                    className={cn(columns === 2 && group.items.length > 1 && 'lg:grid-cols-2')}
                    gap={gap}
                    aria-labelledby={headingId ?? titleId}
                  >
                    {group.items}
                  </Stack>
                </div>
              );
            })}
        </div>
      </div>
      {collapsible && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={bodyId}
          aria-describedby={titleId}
          className="group flex min-h-control-md w-full cursor-pointer items-center justify-center gap-2 rounded-control px-2 text-style-label text-action-text transition-control hover:bg-surface-sunken"
          onClick={(event) => {
            const button = event.currentTarget;
            if (open === undefined) setOwnOpen(!expanded);
            onOpenChange?.(!expanded);
            // Hiding the rest shortens the page above the button, which keeps the focus.
            if (expanded) requestAnimationFrame(() => button.scrollIntoView({ block: 'nearest' }));
          }}
        >
          {expanded ? lessLabel : moreLabel(total - limit)}
          <Icon
            icon={ChevronDown}
            size="md"
            className="transition-control group-aria-expanded:rotate-180"
          />
        </button>
      )}
    </section>
  );
}
