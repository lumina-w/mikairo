import { X } from 'lucide-react';
import { type ReactElement, type ReactNode, type RefObject, useEffect, useRef } from 'react';
import { Chip } from '@/components/atoms/chip/chip';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Stack, type StackColumns, type StackGap } from '@/components/atoms/stack/stack';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';
import { InfoPopover, type InfoPopoverProps } from '@/lib/info-popover';

/** A filter that narrows the items now, shown as a chip the person can remove. */
export interface SectionFilter {
  /** A key unique within the section, such as `area-health`. */
  key: string;
  /** What it filters by, such as "Area: Health". */
  label: string;
  /** Runs when the person removes it; the product then leaves it out of `filters`. */
  onRemove: () => void;
  /** The accessible name of its remove button, such as "Remove the filter Area: Health". */
  removeLabel: string;
}

/**
 * The top of a section of a long page: its name, how far it is, its controls and, under them, the
 * filters that are on.
 */
export function SectionHeader({
  children,
  description,
  filters = [],
  filtersLabel,
  info,
  progress,
  sectionRef,
  title,
  titleId,
}: {
  /** The controls at the end of the line. */
  children?: ReactNode;
  /** One short line under the title that says what the section shows. */
  description?: string | undefined;
  filters?: readonly SectionFilter[] | undefined;
  filtersLabel?: string | undefined;
  /** Explains the section: an info button after the title opens it in a Popover. */
  info?: InfoPopoverProps | undefined;
  progress?: string | undefined;
  /** The section, which takes the focus when no filter and no control is left. */
  sectionRef: RefObject<HTMLElement | null>;
  title: string;
  titleId: string;
}) {
  const actionRef = useRef<HTMLDivElement>(null);
  const filtersRef = useRef<HTMLUListElement>(null);
  const removed = useRef<number | null>(null);
  const filterKeys = filters.map((filter) => filter.key).join(' ');
  // The focus of a removed filter moves to the one that takes its place, then to the control that
  // chose it, the last of the line, and to the section itself when there is neither.
  useEffect(() => {
    if (removed.current === null) return;
    const buttons = [...(filtersRef.current?.querySelectorAll('button') ?? [])];
    const next =
      buttons[Math.min(removed.current, buttons.length - 1)] ??
      [...(actionRef.current?.querySelectorAll<HTMLElement>('button, a[href]') ?? [])].at(-1) ??
      sectionRef.current;
    removed.current = null;
    next?.focus();
  }, [filterKeys, sectionRef]);

  const heading = (
    <Text as="h2" id={titleId} variant="heading2">
      {title}
      {progress && ' '}
      {progress && (
        <Text as="span" variant="body" tone="muted" className="tabular-nums">
          {`· ${progress}`}
        </Text>
      )}
    </Text>
  );
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-col gap-1">
          {info ? (
            <div data-part="info" className="flex min-w-0 items-center gap-1">
              {heading}
              <InfoPopover {...info} />
            </div>
          ) : (
            heading
          )}
          {description && (
            <Text as="p" variant="bodySm" tone="muted" data-part="description">
              {description}
            </Text>
          )}
        </div>
        {children && (
          <div ref={actionRef} className="flex flex-wrap items-center gap-2">
            {children}
          </div>
        )}
      </div>
      {filters.length > 0 && (
        <ul
          ref={filtersRef}
          aria-label={filtersLabel}
          className="m-0 flex list-none flex-wrap gap-2 p-0"
        >
          {filters.map((filter, index) => (
            <li key={filter.key} className="flex max-w-full">
              <Chip kind="static" size="sm" className="max-w-full pe-1">
                <span className="truncate">{filter.label}</span>
                <IconButton
                  type="button"
                  shape="circle"
                  icon={X}
                  aria-label={filter.removeLabel}
                  onClick={() => {
                    removed.current = index;
                    filter.onRemove();
                  }}
                  className="relative size-(--mk-size-icon-button-sm) before:absolute before:-inset-1.5 before:content-['']"
                />
              </Chip>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export interface SectionList {
  heading?: ReactNode;
  items: readonly ReactElement[];
  key: string;
  /** The ids of what names the list. */
  labelledBy: string;
}

/**
 * The lists of a section, each under its heading. In two columns the lists of one item sit side by
 * side and a longer one takes the whole width.
 */
export function SectionLists({
  columns,
  gap,
  lists,
}: {
  columns: StackColumns;
  gap: StackGap;
  lists: readonly SectionList[];
}) {
  return (
    <div
      className={cn(
        'grid min-w-0 grid-cols-1 items-start gap-x-3 gap-y-5',
        columns === 2 && 'lg:grid-cols-2 @tablet:grid-cols-2',
      )}
    >
      {lists
        .filter((list) => list.items.length > 0)
        .map((list) => (
          <div
            key={list.key}
            data-part="group"
            className={cn(
              'flex min-w-0 flex-col gap-2',
              columns === 2 && list.items.length > 1 && 'lg:col-span-2 @tablet:col-span-2',
            )}
          >
            {list.heading}
            <Stack
              as="ul"
              // In two columns each item keeps its own height, not that of its neighbour.
              align={columns === 2 ? 'start' : 'stretch'}
              columns={columns}
              className={cn(columns === 2 && list.items.length > 1 && 'lg:grid-cols-2')}
              gap={gap}
              aria-labelledby={list.labelledBy}
            >
              {list.items}
            </Stack>
          </div>
        ))}
    </div>
  );
}
