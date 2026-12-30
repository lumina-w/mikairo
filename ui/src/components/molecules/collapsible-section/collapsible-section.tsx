import { ChevronDown } from 'lucide-react';
import { type ReactElement, type ReactNode, useId, useRef, useState } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import type { StackColumns, StackGap } from '@/components/atoms/stack/stack';
import { Breadcrumb, type BreadcrumbStep } from '@/components/molecules/breadcrumb/breadcrumb';
import { type SectionFilter, SectionHeader, SectionLists } from '@/lib/section-parts';

/** Items that go together inside the section. */
export interface CollapsibleSectionGroup {
  /** The list items of the group, in order: each one an `li` with its `key`. */
  items: readonly ReactElement[];
  /** A key unique within the section. */
  key: string;
  /**
   * The steps of its heading, from the widest, such as area and category, each a link when it has
   * an address; no heading without it.
   */
  path?: readonly BreadcrumbStep[];
}

/** A filter that narrows the items now, shown as a chip the person can remove. */
export type CollapsibleSectionFilter = SectionFilter;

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
  /** The filters that narrow the items now, as removable chips under the title. */
  filters?: readonly CollapsibleSectionFilter[];
  /** Names the list of filters, such as "Active filters"; needed with `filters`. */
  filtersLabel?: string;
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
 * its trail; the limit counts items, not groups. Used by Today; a
 * section whose groups open and close is a GroupedSection.
 */
export function CollapsibleSection({
  action,
  columns = 1,
  empty,
  filters,
  filtersLabel,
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

  const sectionRef = useRef<HTMLElement>(null);

  return (
    <section
      ref={sectionRef}
      tabIndex={-1}
      aria-labelledby={titleId}
      className="flex min-w-0 flex-col gap-3"
    >
      <SectionHeader title={title} titleId={titleId} progress={progress} filters={filters} filtersLabel={filtersLabel} sectionRef={sectionRef}>
        {action}
      </SectionHeader>
      <div id={bodyId} className="@container min-w-0">
        {total === 0 && empty}
        <SectionLists
          columns={columns}
          gap={gap}
          lists={shown.map((group) => {
            const headingId = group.path?.length ? `${baseId}-${group.key}` : undefined;
            return {
              key: group.key,
              items: group.items,
              labelledBy: headingId ?? titleId,
              heading: group.path && headingId && (
                <Breadcrumb headingLevel={3} id={headingId} items={group.path} />
              ),
            };
          })}
        />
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
