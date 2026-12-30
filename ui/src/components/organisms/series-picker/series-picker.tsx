import * as RadioGroup from '@radix-ui/react-radio-group';
import { type ReactNode, useId, useState } from 'react';
import { Skeleton } from '@/components/atoms/skeleton/skeleton';
import { Text } from '@/components/atoms/text/text';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { EmptyState } from '@/components/molecules/empty-state/empty-state';
import { FieldMessage } from '@/components/molecules/field-message/field-message';
import { Pagination } from '@/components/molecules/pagination/pagination';
import { SeriesRow, type SeriesRowProps } from '@/components/molecules/series-row/series-row';
import { SkeletonRegion } from '@/components/molecules/skeleton-region/skeleton-region';
import type { TreePickerPages } from '@/components/organisms/tree-picker/tree-picker';
import { cn } from '@/lib/cn';

/** One series of `GET /calendar/series`, as its SeriesRow shows it. */
export type SeriesPickerItem = SeriesRowProps;

/** What the picker says when the connected calendars have no series. */
export interface SeriesPickerEmpty {
  /** The one way forward, such as a Link to the calendar settings or a Button that refreshes. */
  action: ReactNode;
  /** Why the list is empty and what the action does, in one or two sentences. */
  description: string;
  /** What is empty, such as "No series in your calendars". */
  title: string;
}

/** The parts of a long list and their words, the same as those of TreePicker. */
export type SeriesPickerPages = TreePickerPages;

export interface SeriesPickerProps {
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /** The series chosen at first when the picker owns its state. */
  defaultValue?: string;
  /** What the picker shows when `series` is empty and it is not loading. */
  empty: SeriesPickerEmpty;
  /** The error under the list, such as "Choose a series"; it marks the group invalid and is announced. */
  error?: string;
  /** A hint under the list, read with the group. */
  hint?: string;
  /** The question the list answers, such as "Calendar series"; it names the group. */
  legend: string;
  /** Hides the legend on screen and keeps it for assistive technology, when a heading already asks it. */
  legendHidden?: boolean;
  /** Draws three skeleton rows in a SkeletonRegion in place of the list while `GET /calendar/series` loads. */
  loading?: boolean;
  /** Said once to screen readers while the series load, such as "Loading series"; the legend by default. */
  loadingLabel?: string;
  /** Called with the id of the series the person chooses. */
  onValueChange?: (value: string) => void;
  /**
   * Shows the series in parts of `size` rows, with a Pagination under them, so the list fits where
   * it is. It opens on the part of the chosen series. Left out, every row shows in one list.
   */
  pages?: SeriesPickerPages;
  /** Marks the group required (`aria-required`); the product sets `error` when none is chosen. */
  required?: boolean;
  /** The series, in the order they show; the product keeps taken ones, blocked. */
  series: readonly SeriesPickerItem[];
  /** The chosen series when the product owns the state; pair it with `onValueChange`. */
  value?: string;
}

const frame = 'overflow-hidden rounded-card border border-border bg-surface';

/**
 * Chooses the calendar series a calendar habit holds: a fieldset named by its legend around a
 * radio group of SeriesRows, one tab stop with the arrow keys. It draws skeleton rows while the
 * series load and an EmptyState when the calendars have none.
 */
export function SeriesPicker({
  className,
  defaultValue,
  empty,
  error,
  hint,
  legend,
  legendHidden = false,
  loading = false,
  loadingLabel,
  onValueChange,
  pages,
  required = false,
  series,
  value,
}: SeriesPickerProps) {
  const id = useId();
  const legendId = `${id}-legend`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const [own, setOwn] = useState(defaultValue ?? '');
  const current = value ?? own;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined;

  const count = pages ? Math.max(1, Math.ceil(series.length / pages.size)) : 1;
  // Until a part is opened, the one of the chosen series shows, also when the series load later.
  const [opened, setOpened] = useState<number>();
  const chosen = series.findIndex((item) => item.value === current);
  const page = Math.min(
    opened ?? (pages && chosen >= 0 ? Math.floor(chosen / pages.size) + 1 : 1),
    count,
  );
  const shown = pages ? series.slice((page - 1) * pages.size, page * pages.size) : series;

  let body: ReactNode;
  if (loading) {
    body = (
      <SkeletonRegion label={loadingLabel ?? legend}>
        <div className={cn(frame, 'divide-y divide-border')}>
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-start gap-3 px-4 py-3">
              <span className="flex h-lh shrink-0 items-center text-style-label">
                <Skeleton shape="circle" className="size-5" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex h-lh items-center text-style-label">
                  <Skeleton width="60%" />
                </span>
                <span className="flex h-lh items-center text-style-body-sm">
                  <Skeleton width="80%" />
                </span>
              </div>
            </div>
          ))}
        </div>
      </SkeletonRegion>
    );
  } else if (series.length === 0) {
    body = (
      <div className={frame}>
        <EmptyState
          action={empty.action}
          headingLevel={3}
          illustration="sessions-locked-calendar"
          size="card"
          title={empty.title}
        >
          {empty.description}
        </EmptyState>
      </div>
    );
  } else {
    body = (
      <RadioGroup.Root
        value={current}
        onValueChange={(next) => {
          if (value === undefined) setOwn(next);
          onValueChange?.(next);
        }}
        required={required}
        aria-labelledby={legendId}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        aria-required={required || undefined}
        className={cn(
          frame,
          pages?.columns === 2
            ? // Each row draws its line; the frame clips the ones along its edge.
              'grid grid-cols-1 *:-mb-px *:border-b *:border-border @regular:grid-cols-2 @regular:*:odd:border-e'
            : 'flex flex-col divide-y divide-border',
        )}
      >
        {shown.map((item) => (
          <SeriesRow key={item.value} {...item} />
        ))}
      </RadioGroup.Root>
    );
  }

  return (
    <fieldset className={cn('m-0 flex min-w-0 flex-col gap-2 border-0 p-0', className)}>
      <legend id={legendId} className="mb-1 p-0">
        {legendHidden ? (
          <VisuallyHidden>{legend}</VisuallyHidden>
        ) : (
          <Text as="span" variant="label">
            {legend}
          </Text>
        )}
      </legend>
      {body}
      {pages && !loading && count > 1 && (
        <Pagination
          label={pages.name}
          page={page}
          pageCount={count}
          onPageChange={setOpened}
          pageLabel={pages.pageLabel}
          previousLabel={pages.previousLabel}
          nextLabel={pages.nextLabel}
          firstPageReason={pages.firstPageReason}
          lastPageReason={pages.lastPageReason}
          status={pages.status(page, count)}
        />
      )}
      {hint && (
        <FieldMessage id={hintId} tone="helper">
          {hint}
        </FieldMessage>
      )}
      {error && (
        <FieldMessage id={errorId} tone="error">
          {error}
        </FieldMessage>
      )}
    </fieldset>
  );
}
