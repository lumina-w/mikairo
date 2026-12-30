import { ChevronDown, ChevronRight, CircleCheck } from 'lucide-react';
import { cloneElement, type ReactElement, type ReactNode, useId, useRef, useState } from 'react';
import { Button } from '@/components/atoms/button/button';
import { type CategoryColor, CategoryDot } from '@/components/atoms/category-dot/category-dot';
import { Icon } from '@/components/atoms/icon/icon';
import { Link } from '@/components/atoms/link/link';
import type { StackColumns, StackGap } from '@/components/atoms/stack/stack';
import { Text } from '@/components/atoms/text/text';
import { Breadcrumb, type BreadcrumbStep } from '@/components/molecules/breadcrumb/breadcrumb';
import { cn } from '@/lib/cn';
import { type SectionFilter, SectionHeader, SectionLists } from '@/lib/section-parts';

/** Items that go together inside a group, such as the habits of a category. It never collapses. */
export interface GroupedSectionSubgroup {
  /**
   * Its name, a link when it has an address; the only one of a group goes on the group's line.
   * Without it the items follow the group's name.
   */
  heading?: BreadcrumbStep;
  /** The list items, in order: each one an `li` with its `key`. */
  items: readonly ReactElement[];
  /** A key unique within its group. */
  key: string;
}

/** A group that opens and closes, such as a life area, a day or a status. */
export interface GroupedSectionGroup {
  /** The colour of the dot before the name, when the group has one, such as a life area. */
  color?: CategoryColor;
  /** Whether nothing is left to do in it: a check shows, named by `completeLabel`. */
  complete?: boolean;
  /** The address its name leads to; the chevron still opens and closes the group. */
  href?: string;
  /** A key unique within the section. */
  key: string;
  /** The name of the group; without it the items always show, with nothing to collapse. */
  label?: string;
  /** A router link the name renders in, instead of `href`. */
  link?: ReactElement;
  /** How far the group is, also shown while it is closed, such as "3 of 5". */
  progress?: string;
  subgroups: readonly GroupedSectionSubgroup[];
}

export interface GroupedSectionProps {
  /** The controls of the whole section beside the title, such as a view selector and Filter. */
  action?: ReactNode;
  /** The text of the button that closes every group, such as "Collapse all". */
  collapseAllLabel: string;
  /**
   * The columns of the items: `2` lays two on a desktop screen (1024 px) or from 768 px of the
   * space it has. One by default.
   */
  columns?: StackColumns;
  /** What the check of a complete group says, such as "All done". */
  completeLabel: string;
  /** What shows in place of the groups when there is nothing, such as after filtering. */
  empty?: ReactNode;
  /** The text of the button that opens every group, such as "Expand all". */
  expandAllLabel: string;
  /** The filters that narrow the items now, as removable chips under the title. */
  filters?: readonly SectionFilter[];
  /** Names the list of filters, such as "Active filters"; needed with `filters`. */
  filtersLabel?: string;
  /** The space between two items. */
  gap?: StackGap;
  /** The groups, in order, each with its subgroups and items. */
  groups: readonly GroupedSectionGroup[];
  /** Runs with the keys of the groups to open or close; pair it with `openKeys`. */
  onOpenChange?: (keys: readonly string[], open: boolean) => void;
  /** The keys of the open groups, when the product owns the state; left out, all start open. */
  openKeys?: readonly string[];
  /** How far the section is, after the title, such as "2 of 7". */
  progress?: string;
  /** What the section holds, such as "Tasks"; an `h2`. */
  title: string;
}

/** A name with an address on the line of a group: it lies over the target of its button. */
function LineLink({
  className,
  to: { href, label, link },
}: {
  className: string;
  to: Pick<BreadcrumbStep, 'href' | 'label' | 'link'>;
}) {
  const classes = cn('relative z-1 inline-flex min-h-6 items-center', className);
  return link ? (
    <Link asChild className={classes}>
      {cloneElement(link, undefined, label)}
    </Link>
  ) : (
    <Link href={href} className={classes}>
      {label}
    </Link>
  );
}

/** The name of the only subgroup, on the line of its group and outside its button. */
function InlineHeading({ heading }: { heading: BreadcrumbStep }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      <Icon icon={ChevronRight} size="xs" tone="subtle" className="rtl:-scale-x-100" />
      {heading.link || heading.href ? (
        <LineLink to={heading} className="text-style-body-sm" />
      ) : (
        <Text as="span" variant="bodySm" tone="muted">
          {heading.label}
        </Text>
      )}
    </span>
  );
}

/**
 * A titled section of a long page whose items come in groups that open and close, each with its
 * progress in sight. A closed group hides only its items: its name, its progress and the names of
 * its smaller groups stay. With two groups or more, one button opens or closes them all. Used by
 * the habits, tasks, savings and measurements of Today.
 */
export function GroupedSection({
  action,
  collapseAllLabel,
  columns = 1,
  completeLabel,
  empty,
  expandAllLabel,
  filters,
  filtersLabel,
  gap = 3,
  groups,
  onOpenChange,
  openKeys,
  progress,
  title,
}: GroupedSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const [closed, setClosed] = useState<readonly string[]>([]);
  const isOpen = (key: string) => (openKeys ? openKeys.includes(key) : !closed.includes(key));
  const change = (keys: readonly string[], open: boolean) => {
    if (!openKeys)
      setClosed((before) => [...before.filter((key) => !keys.includes(key)), ...(open ? [] : keys)]);
    onOpenChange?.(keys, open);
  };
  const filled = groups.filter((group) => group.subgroups.some((sub) => sub.items.length > 0));
  const collapsible = filled.filter((group) => group.label).map((group) => group.key);
  const allOpen = collapsible.every(isOpen);

  return (
    <section ref={sectionRef} tabIndex={-1} aria-labelledby={titleId} className="flex min-w-0 flex-col gap-3">
      <SectionHeader
        title={title}
        titleId={titleId}
        progress={progress}
        filters={filters}
        filtersLabel={filtersLabel}
        sectionRef={sectionRef}
      >
        {(collapsible.length > 1 || action) && (
<>
        {collapsible.length > 1 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-describedby={titleId}
            onClick={() =>
              change(
                collapsible.filter((key) => isOpen(key) === allOpen),
                !allOpen,
              )
            }
          >
            {allOpen ? collapseAllLabel : expandAllLabel}
          </Button>
        )}
        {action}
</>
)}
      </SectionHeader>
      {filled.length === 0 && empty}
      <div className="@container flex min-w-0 flex-col gap-2">
        {filled.map((group) => {
          const id = `${baseId}-${group.key}`;
          const subgroups = group.subgroups.filter((sub) => sub.items.length > 0);
          const only = group.label && subgroups.length === 1 ? subgroups[0]?.heading : undefined;
          const open = !group.label || isOpen(group.key);
          const lists = (
            <SectionLists
              closed={!open}
              columns={columns}
              gap={gap}
              lists={subgroups.map(({ heading, items, key }) => {
                const headingId = heading && !only ? `${id}-${key}` : undefined;
                return {
                  key,
                  items,
                  labelledBy: [group.label && id, headingId].filter(Boolean).join(' ') || titleId,
                  heading: heading && headingId && (
                    <Breadcrumb
                      headingLevel={group.label ? 4 : 3}
                      id={headingId}
                      items={[heading]}
                    />
                  ),
                };
              })}
            />
          );
          if (!group.label) return <div key={group.key}>{lists}</div>;
          const status = Boolean(group.progress || group.complete);
          const linked = Boolean(group.link || group.href);
          // Its target is the whole line; the links of the line lie over it.
          const toggle = {
            type: 'button',
            'aria-expanded': open,
            'aria-controls': `${id}-panel`,
            'aria-describedby': status ? `${id}-status` : undefined,
            onClick: () => change([group.key], !open),
          } as const;
          const chevron = (
            <Icon
              icon={ChevronDown}
              size="md"
              tone="muted"
              className={cn('transition-control', open && 'rotate-180')}
            />
          );
          return (
            <div key={group.key} data-part="collapsible">
              <div className="relative flex min-h-control-md items-center gap-2 rounded-control px-2 transition-control hover:bg-surface-sunken">
                {group.color && <CategoryDot color={group.color} size="md" />}
                <h3 id={id} className="m-0 flex min-w-0 flex-wrap items-center gap-x-1">
                  {linked ? (
                    <span id={`${id}-name`}>
                      <LineLink
                        to={{ label: group.label, href: group.href, link: group.link }}
                        className="text-style-label"
                      />
                    </span>
                  ) : (
                    <button
                      {...toggle}
                      className="min-w-0 cursor-pointer rounded-sm text-start text-style-label break-words text-fg after:absolute after:inset-0 after:content-['']"
                    >
                      {group.label}
                    </button>
                  )}
                  {only && ' '}
                  {only && <InlineHeading heading={only} />}
                </h3>
                {status && (
                  <span id={`${id}-status`} className="inline-flex flex-none items-center gap-1">
                    {group.progress && (
                      <Text as="span" variant="bodySm" tone="muted" className="tabular-nums">
                        {group.progress}
                      </Text>
                    )}{' '}
                    {group.complete && (
                      <Icon icon={CircleCheck} size="sm" tone="success" label={completeLabel} />
                    )}
                  </span>
                )}
                {linked ? (
                  <button
                    {...toggle}
                    aria-labelledby={`${id}-name`}
                    className="ms-auto flex flex-none cursor-pointer rounded-sm after:absolute after:inset-0 after:content-['']"
                  >
                    {chevron}
                  </button>
                ) : (
                  <span className="ms-auto flex flex-none">{chevron}</span>
                )}
              </div>
              <div
                id={`${id}-panel`}
                // Closed, only the names of its smaller groups are left to show.
                hidden={!open && (Boolean(only) || subgroups.every((sub) => !sub.heading))}
                className="pt-2 pb-3"
              >
                {lists}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
