import { ChevronLeft, ChevronRight } from 'lucide-react';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export interface PaginationProps {
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /** What the pages belong to, such as "Pages of notifications"; names the landmark. */
  label: string;
  /** Why the next button is disabled on the last page, such as "This is the last page". */
  lastPageReason: string;
  /** Names the next button, a chevron with no visible text, such as "Next page". */
  nextLabel: string;
  /** Called with the page the person asks for, from 1; the product shows it. */
  onPageChange: (page: number) => void;
  /** The page shown, from 1; the product owns it. */
  page: number;
  /** How many pages there are; with one page or none nothing renders. */
  pageCount: number;
  /** Names a page button from its number, such as `(page) => \`Page ${page}\``. */
  pageLabel: (page: number) => string;
  /** Why the previous button is disabled on the first page, such as "This is the first page". */
  firstPageReason: string;
  /** Names the previous button, a chevron with no visible text, such as "Previous page". */
  previousLabel: string;
  /**
   * Where the person is, such as "Page 2 of 5": announced when it changes, and seen between the
   * two buttons where the page numbers do not fit.
   */
  status: string;
}

type Slot = number | 'gap-start' | 'gap-end';

/** At most seven slots, so the row keeps its width: the ends, the page and its neighbours. */
function slotsOf(page: number, pageCount: number): Slot[] {
  const range = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, index) => from + index);
  if (pageCount <= 7) return range(1, pageCount);
  if (page <= 4) return [...range(1, 5), 'gap-end', pageCount];
  if (page >= pageCount - 3) return [1, 'gap-start', ...range(pageCount - 4, pageCount)];
  return [1, 'gap-start', page - 1, page, page + 1, 'gap-end', pageCount];
}

/**
 * The pages of a list that shows one at a time: the previous button, the page numbers and the next
 * button. In a narrow container the numbers give way to the status, such as "Page 2 of 5". An edge
 * it cannot pass keeps its button focusable and says why.
 */
export function Pagination({
  className,
  firstPageReason,
  label,
  lastPageReason,
  nextLabel,
  onPageChange,
  page,
  pageCount,
  pageLabel,
  previousLabel,
  status,
}: PaginationProps) {
  if (pageCount <= 1) return null;
  const blocked = (edge: boolean, reason: string) =>
    edge ? { disabled: true as const, disabledReason: reason } : {};

  return (
    <nav aria-label={label} className={cn('@container w-full', className)}>
      <div className="flex items-center justify-center gap-1">
        <IconButton
          variant="ghost"
          icon={ChevronLeft}
          aria-label={previousLabel}
          // The chevrons point along the reading direction, so they mirror in a right-to-left page.
          className="rtl:[&_svg]:-scale-x-100"
          onClick={() => onPageChange(page - 1)}
          {...blocked(page <= 1, firstPageReason)}
        />
        <ol data-part="pages" className="m-0 hidden list-none items-center gap-1 p-0 @regular:flex">
          {slotsOf(page, pageCount).map((slot) =>
            typeof slot === 'number' ? (
              <li key={slot}>
                <button
                  type="button"
                  aria-label={pageLabel(slot)}
                  aria-current={slot === page ? 'page' : undefined}
                  className={cn(
                    'inline-flex size-tap cursor-pointer items-center justify-center rounded-control text-style-control tabular-nums transition-control',
                    slot === page
                      ? 'bg-action text-on-action forced-colors:outline-2'
                      : 'text-fg-muted hover:bg-surface-sunken hover:text-fg active:bg-surface-sunken',
                  )}
                  onClick={() => {
                    if (slot !== page) onPageChange(slot);
                  }}
                >
                  {slot}
                </button>
              </li>
            ) : (
              <li
                key={slot}
                aria-hidden="true"
                data-part="gap"
                className="inline-flex size-tap items-center justify-center text-fg-subtle"
              >
                …
              </li>
            ),
          )}
        </ol>
        <Text
          as="span"
          role="status"
          variant="bodySm"
          tone="muted"
          className="px-2 text-center tabular-nums @regular:sr-only"
        >
          {status}
        </Text>
        <IconButton
          variant="ghost"
          icon={ChevronRight}
          aria-label={nextLabel}
          className="rtl:[&_svg]:-scale-x-100"
          onClick={() => onPageChange(page + 1)}
          {...blocked(page >= pageCount, lastPageReason)}
        />
      </div>
    </nav>
  );
}
