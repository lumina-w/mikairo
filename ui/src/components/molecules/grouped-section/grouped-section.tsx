import { ChevronDown, CircleCheck, Ellipsis } from 'lucide-react';
import {
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  useId,
  useRef,
  useState,
} from 'react';
import { Button } from '@/components/atoms/button/button';
import { type CategoryColor, CategoryDot } from '@/components/atoms/category-dot/category-dot';
import {
  DragHandle,
  type DragHandleDirection,
  type DragHandleDisabledProps,
} from '@/components/atoms/drag-handle/drag-handle';
import { Icon } from '@/components/atoms/icon/icon';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import type { StackColumns, StackGap } from '@/components/atoms/stack/stack';
import { Text } from '@/components/atoms/text/text';
import { Breadcrumb, type BreadcrumbStep } from '@/components/molecules/breadcrumb/breadcrumb';
import { InlineTextField } from '@/components/molecules/inline-text-field/inline-text-field';
import { Menu, type MenuItem } from '@/components/molecules/menu/menu';
import type { StageHeadingRenameField } from '@/components/molecules/stage-heading/stage-heading';
import { cn } from '@/lib/cn';
import type { InfoPopoverProps } from '@/lib/info-popover';
import { type SectionFilter, SectionHeader, SectionLists } from '@/lib/section-parts';
import { useSoftFold, useSoftHeight } from '@/lib/soft-changes';
import { useSoftOrder } from '@/lib/soft-order';

/** What hangs from an item, such as the months of a quarter. */
export interface GroupedSectionDetails {
  /** The list items, in order: each one an `li` with its `key`. */
  items: readonly ReactElement[];
  /** Names the chevron that opens them and their list, such as "Months of First quarter". */
  label: string;
  /** Runs when the person opens or closes them; pair it with `open`. */
  onOpenChange?: (open: boolean) => void;
  /** Whether they show, when the product owns the state; left out, they start closed. */
  open?: boolean;
}

/** An item with more under it: its row and what a chevron at its end opens and closes. */
export interface GroupedSectionItem {
  details: GroupedSectionDetails;
  /** A key unique within its subgroup. */
  key: string;
  /** The row, such as a ListRow; never an `li`, which the section draws around it. */
  row: ReactElement;
}

/** Items that go together inside a group, such as the habits of a category. It closes with its group. */
export interface GroupedSectionSubgroup {
  /**
   * Its name, a link; the only one of an open group with an address goes on the group's line.
   * Without it the items follow the group's name.
   */
  heading?: BreadcrumbStep;
  /** The list items, in order: an `li` with its `key`, or a row with `details` under it. */
  items: readonly (GroupedSectionItem | ReactElement)[];
  /** A key unique within its group. */
  key: string;
}

/** The drag handle of a group the person orders, which moves it with a pointer or the arrow keys. */
export interface GroupedSectionMove {
  /** Why the order cannot change now, such as "Remove the filters to move it", in a tooltip. */
  disabledReason?: string;
  /** How to move the group with the keyboard, read as the handle's description. */
  instructions: string;
  /** The name of the handle, with the group in it, such as "Move To buy". */
  label: string;
  /** Runs with `up` or `down` when the person presses an arrow key on the handle. */
  onMove: (direction: DragHandleDirection) => void;
  /** Runs when a pointer presses the handle, so the product can start dragging the group. */
  onPointerDown?: (event: PointerEvent<HTMLButtonElement>) => void;
}

/** The field that takes the place of the line of a group while the person renames it. */
export interface GroupedSectionRenaming {
  /** The texts of the field, the same as those of a StageHeading. */
  field: StageHeadingRenameField;
  /** Runs on Escape and on the cancel button; the product leaves the rename then. */
  onCancel: () => void;
  /** Runs on Enter and on the save button with the new name, trimmed. */
  onRename: (name: string) => void;
}

/** A group that opens and closes, such as a life area, a day or a status. */
export interface GroupedSectionGroup {
  /** The menu of a group the person made, such as Rename, Move up and Delete. */
  actions?: readonly MenuItem[];
  /** Names the menu and its button, with the group in it, such as "Actions for To buy"; needed with `actions`. */
  actionsLabel?: string;
  /** The colour of the dot before the name, when the group has one, such as a life area. */
  color?: CategoryColor;
  /** Whether nothing is left to do in it: a check shows, named by `completeLabel`. */
  complete?: boolean;
  /** What its panel says with no items, such as "No tasks yet"; with it an empty group still shows. */
  empty?: ReactNode;
  /** A control under its items, such as "Add task"; with it an empty group still shows. */
  footer?: ReactNode;
  /** The address its name leads to; the chevron still opens and closes the group. */
  href?: string;
  /** A key unique within the section. */
  key: string;
  /** The name of the group; without it the items always show, with nothing to collapse. */
  label?: string;
  /** A router link the name renders in, instead of `href`. */
  link?: ReactElement;
  /** The drag handle of the group; left out, the group cannot be moved. */
  move?: GroupedSectionMove;
  /** How far the group is, also shown while it is closed, such as "3 of 5". */
  progress?: string;
  /** Set while the person renames the group: a field takes the place of its line. */
  renaming?: GroupedSectionRenaming;
  subgroups: readonly GroupedSectionSubgroup[];
}

export interface GroupedSectionProps {
  /** The controls of the whole section beside the title, such as a view selector and Filter. */
  action?: ReactNode;
  /** The text of the button while any group is open, which closes them all, such as "Collapse all". */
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
  /** The text of the button while every group is closed, which opens them all, such as "Expand all". */
  expandAllLabel: string;
  /** The filters that narrow the items now, as removable chips under the title. */
  filters?: readonly SectionFilter[];
  /** Names the list of filters, such as "Active filters"; needed with `filters`. */
  filtersLabel?: string;
  /** The space between two items. */
  gap?: StackGap;
  /** The groups, in order, each with its subgroups and items. */
  groups: readonly GroupedSectionGroup[];
  /** The id of the section, for a menu of the page that scrolls to it and moves the focus to it. */
  id?: string;
  /** Explains the section: an info button after the title opens it in a Popover. */
  info?: InfoPopoverProps;
  /** Runs with the keys of the groups to open or close; pair it with `openKeys`. */
  onOpenChange?: (keys: readonly string[], open: boolean) => void;
  /** The keys of the open groups, when the product owns the state; left out, all start open. */
  openKeys?: readonly string[];
  /** How far the section is, after the title, such as "2 of 7". */
  progress?: string;
  /**
   * Slides the items and the groups to their new place when their order changes, for a list the
   * person orders; the `key` of an item is then unique in the whole section. One that goes to a
   * closed group slides under its line.
   */
  softOrder?: boolean;
  /** What the section holds, such as "Tasks"; an `h2`. */
  title: string;
}

/** The props that stop a handle and say why, or none while the group can move. */
function heldProps(reason: string | undefined): DragHandleDisabledProps {
  return reason ? { disabled: true, disabledReason: reason } : {};
}

/** What a group holds, which unfolds under its line and folds back. */
function GroupPanel({ children, id, open }: { children: ReactNode; id: string; open: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useSoftFold(() => ref.current, open);
  return (
    <div ref={ref} id={id} hidden={!open} className="pt-2 pb-3">
      {/* The line under the dot of the group holds everything that belongs to it. */}
      <div data-part="tree" className="ms-3.5 border-s border-border-control ps-4">
        {children}
      </div>
    </div>
  );
}

/** An item and what hangs from it, apart from the groups: one button for all never opens it. */
function DetailedItem({ details, row }: Omit<GroupedSectionItem, 'key'>) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const open = details.open ?? shown;
  const toggle = () => {
    setShown(!open);
    details.onOpenChange?.(!open);
  };
  return (
    <li className="min-w-0 list-none">
      <div className="flex min-w-0 items-center gap-1">
        <div className="min-w-0 flex-1">{row}</div>
        {details.items.length > 0 && (
          <IconButton
            type="button"
            icon={ChevronDown}
            aria-label={details.label}
            aria-expanded={open}
            aria-controls={id}
            onClick={toggle}
            className={cn('flex-none [&_svg]:transition-control', open && '[&_svg]:rotate-180')}
          />
        )}
      </div>
      {details.items.length > 0 && (
        <GroupPanel id={id} open={open}>
          <ul aria-label={details.label} className="m-0 flex list-none flex-col gap-1 p-0">
            {details.items}
          </ul>
        </GroupPanel>
      )}
    </li>
  );
}

/**
 * A titled section of a long page whose items come in groups that open and close, each with its
 * progress in sight. A closed group hides its items and its smaller groups: only its name and its
 * progress stay. With two groups or more, one button opens or closes them all. An item can hold more
 * under it (`details`), which only its own chevron opens. Used by the habits,
 * tasks, savings and measurements of Today. The groups of a list the person orders, such as the
 * sections of a plan, also take a drag handle, a menu, a new name in place and a control at the end.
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
  id: sectionId,
  info,
  onOpenChange,
  openKeys,
  progress,
  softOrder = false,
  title,
}: GroupedSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const [closed, setClosed] = useState<readonly string[]>([]);
  const isOpen = (key: string) => (openKeys ? openKeys.includes(key) : !closed.includes(key));
  const change = (keys: readonly string[], open: boolean) => {
    if (!openKeys)
      setClosed((before) => [
        ...before.filter((key) => !keys.includes(key)),
        ...(open ? [] : keys),
      ]);
    onOpenChange?.(keys, open);
  };
  const filled = groups.filter(
    (group) =>
      group.subgroups.some((sub) => sub.items.length > 0) ||
      (group.label !== undefined && Boolean(group.empty ?? group.footer)),
  );
  const collapsible = filled.filter((group) => group.label).map((group) => group.key);
  // With anything open the button closes: a complete group starts closed beside the open ones.
  const anyOpen = collapsible.some(isOpen);
  const groupsRef = useRef<HTMLDivElement>(null);
  // An item that joins, leaves or changes group moves what is under it without a jump.
  useSoftHeight(
    groupsRef,
    filled
      .map(({ key, subgroups }) => `${key} ${subgroups.map(({ items }) => items.length).join(' ')}`)
      .join('/'),
  );
  const keysOf = ({ subgroups }: GroupedSectionGroup) =>
    subgroups.flatMap(({ items }) => items.map(({ key }) => String(key)));
  useSoftOrder(
    groupsRef,
    softOrder ? JSON.stringify(filled.map((group) => [group.key, keysOf(group)])) : undefined,
    (box) =>
      filled.flatMap((group, index) => {
        const element = box.children[index];
        if (!(element instanceof HTMLElement)) return [];
        const inside = `group ${group.key}`;
        const rows = [...element.querySelectorAll<HTMLElement>('[data-part="group"] > ul > li')];
        return [
          { element, key: inside },
          ...keysOf(group).flatMap((key, place) => {
            const row = rows[place];
            return row ? [{ cover: element.firstElementChild, element: row, inside, key }] : [];
          }),
        ];
      }),
  );

  return (
    <section
      ref={sectionRef}
      id={sectionId}
      tabIndex={-1}
      aria-labelledby={titleId}
      className="flex min-w-0 flex-col gap-3"
    >
      <SectionHeader
        title={title}
        titleId={titleId}
        progress={progress}
        filters={filters}
        filtersLabel={filtersLabel}
        info={info}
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
                    collapsible.filter((key) => isOpen(key) === anyOpen),
                    !anyOpen,
                  )
                }
              >
                {anyOpen ? collapseAllLabel : expandAllLabel}
              </Button>
            )}
            {action}
          </>
        )}
      </SectionHeader>
      {filled.length === 0 && empty}
      <div ref={groupsRef} className="@container flex min-w-0 flex-col gap-2">
        {filled.map((group) => {
          const id = `${baseId}-${group.key}`;
          const subgroups = group.subgroups.filter((sub) => sub.items.length > 0);
          const { href, label, link } = group;
          // The name of a group with an address is a Breadcrumb, with its only subgroup when open.
          const step: BreadcrumbStep | undefined =
            label === undefined
              ? undefined
              : link
                ? { label, link }
                : href
                  ? { label, href }
                  : undefined;
          const only = step && subgroups.length === 1 ? subgroups[0]?.heading : undefined;
          const open = !group.label || isOpen(group.key);
          const lists = (
            <SectionLists
              columns={columns}
              gap={gap}
              lists={subgroups.map(({ heading, items, key }) => {
                const headingId = heading && !only ? `${id}-${key}` : undefined;
                return {
                  key,
                  items: items.map((item) =>
                    'details' in item ? <DetailedItem {...item} key={item.key} /> : item,
                  ),
                  labelledBy: [group.label && id, headingId].filter(Boolean).join(' ') || titleId,
                  heading: heading && headingId && (
                    <div
                      className={cn(
                        // The branch from the line of the group to the name of its subgroup.
                        group.label &&
                          "relative before:absolute before:-start-4 before:top-1/2 before:w-3 before:border-t before:border-border-control before:content-['']",
                      )}
                    >
                      <Breadcrumb
                        headingLevel={group.label ? 4 : 3}
                        id={headingId}
                        items={[heading]}
                      />
                    </div>
                  ),
                };
              })}
            />
          );
          if (!group.label)
            return (
              <div key={group.key} data-group={group.key}>
                {lists}
              </div>
            );
          const status = Boolean(group.progress || group.complete);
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
            <div key={group.key} data-part="collapsible" data-group={group.key}>
              {group.renaming ? (
                <div className="py-1">
                  <h3 id={id} className="sr-only">
                    {group.label}
                  </h3>
                  <InlineTextField
                    {...group.renaming.field}
                    mode="rename"
                    defaultValue={group.label}
                    maxLength={group.renaming.field.maxLength ?? 80}
                    onSubmit={group.renaming.onRename}
                    onCancel={group.renaming.onCancel}
                  />
                </div>
              ) : (
                <div className="relative flex min-h-control-md items-center gap-2 rounded-control px-2 transition-control hover:bg-surface-sunken">
                  {group.move && (
                    // Over the button of the group, which takes the whole line.
                    <span className="relative z-1 -ms-2 flex flex-none">
                      <DragHandle
                        {...heldProps(group.move.disabledReason)}
                        aria-label={group.move.label}
                        instructions={group.move.instructions}
                        onMove={group.move.onMove}
                        onPointerDown={group.move.onPointerDown}
                      />
                    </span>
                  )}
                  {group.color && <CategoryDot color={group.color} size="md" />}
                  {step ? (
                    <Breadcrumb
                      headingLevel={3}
                      id={id}
                      items={open && only ? [step, only] : [step]}
                      className="relative z-1 min-h-6 min-w-0"
                    />
                  ) : (
                    <h3 id={id} className="m-0 min-w-0">
                      <button
                        {...toggle}
                        className="min-w-0 cursor-pointer rounded-sm text-start text-style-label break-words text-fg after:absolute after:inset-0 after:content-['']"
                      >
                        {group.label}
                      </button>
                    </h3>
                  )}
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
                  {step ? (
                    <button
                      {...toggle}
                      aria-label={group.label}
                      className="ms-auto flex flex-none cursor-pointer rounded-sm after:absolute after:inset-0 after:content-['']"
                    >
                      {chevron}
                    </button>
                  ) : (
                    <span className="ms-auto flex flex-none">{chevron}</span>
                  )}
                  {group.actions && (
                    <span className="relative z-1 -me-2 flex flex-none">
                      <Menu
                        label={group.actionsLabel ?? group.label}
                        items={[...group.actions]}
                        trigger={
                          <IconButton
                            type="button"
                            icon={Ellipsis}
                            aria-label={group.actionsLabel ?? group.label}
                          />
                        }
                      />
                    </span>
                  )}
                </div>
              )}
              <GroupPanel id={`${id}-panel`} open={open}>
                {group.empty !== undefined || group.footer ? (
                  <div className="flex flex-col items-start gap-2">
                    {subgroups.length > 0 ? <div className="w-full">{lists}</div> : group.empty}
                    {group.footer}
                  </div>
                ) : (
                  lists
                )}
              </GroupPanel>
            </div>
          );
        })}
      </div>
    </section>
  );
}
