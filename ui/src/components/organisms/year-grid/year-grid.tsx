import { ChevronDown } from 'lucide-react';
import { cloneElement, type ReactElement, type ReactNode, useId, useRef, useState } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Card } from '@/components/atoms/card/card';
import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { Icon } from '@/components/atoms/icon/icon';
import { Link } from '@/components/atoms/link/link';
import {
  StatusControl,
  type StatusControlStatus,
} from '@/components/atoms/status-control/status-control';
import { Text } from '@/components/atoms/text/text';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { WeekTableMark } from '@/components/organisms/week-table/week-table';
import { cn } from '@/lib/cn';
import { InfoPopover, type InfoPopoverProps } from '@/lib/info-popover';
import { type SectionFilter, SectionHeader } from '@/lib/section-parts';
import { useSoftRows } from '@/lib/soft-changes';
import { stickyCell, type TableDetail, TableShare, treeIndent, treeLine } from '@/lib/table-parts';

/** The state of what an objective expects in a quarter, as the API's `CheckpointState` sends it. */
export type YearGridState = 'locked' | 'missed' | 'open' | 'reached';

/** From 0 to 100; or, for a cell left blank, why it has no share: it is read and never shown. */
export type YearGridShare = number | string;

/** What a cell or a share opens: its name, the hint of its Tooltip and what a press runs. */
export type YearGridDetail = TableDetail;

/** What an objective expects in a quarter. */
export interface YearGridCell {
  /** Makes the cell a button, named by its `label`, with its hint in a Tooltip. */
  detail?: Omit<YearGridDetail, 'label'>;
  /** Left out of the table: the half-year is told in the detail of the quarter. */
  halfYear?: boolean;
  /** The whole cell in words: "Emergency fund, first quarter: $500 of $500, reached". */
  label: string;
  /** The state, drawn with the marks of the WeekTable. */
  state: YearGridState;
  /** What it expects or how it ended, such as "20 books" or "18 of 20 books"; up to two lines. */
  value?: string;
}

export interface YearGridRow {
  /**
   * One entry per quarter, in order, or `null` with nothing expected in it. Of a list, the first
   * that is not of a half-year shows.
   */
  cells: readonly (YearGridCell | readonly YearGridCell[] | null)[];
  /** Identifies the objective. */
  id: string;
  /** The router link or the anchor that opens the objective; it takes the title as its text. */
  link: ReactElement<{ children?: string }>;
  /** A line under the title, such as its progress: "25%, expected 30%". */
  note?: string;
  /** The title of the objective, as the person wrote it. */
  title: string;
  /** How far the objective is in the year, from 0 to 100, in the total column. */
  total?: number;
}

export interface YearGridArea {
  /** The area colour the product maps, such as `orange`. */
  color: CategoryColor;
  /** Identifies the area. */
  key: string;
  /** The name of the area, such as "Money". */
  label: string;
  /** The objectives of the area; an area without any is left out. */
  rows: readonly YearGridRow[];
  /** The share of each quarter, in order. */
  shares?: readonly YearGridShare[];
  /** What the area holds, so a closed one still says it, such as "3 objectives". */
  summary?: string;
  /** The share of the year. */
  total?: YearGridShare;
}

export interface YearGridQuarter {
  /** A few words under the name, such as "4 objectives". */
  count: string;
  /** The quarter that is running today, highlighted. */
  current?: boolean;
  /** The name of the quarter, such as "First quarter", read in place of `shortLabel`. */
  label: string;
  /** The router link or the anchor that opens the quarter; it takes the names as its content. */
  link: ReactElement<{ children?: string }>;
  /** The share of every objective in the quarter. */
  share?: YearGridShare;
  /** The name as it shows, such as "Q1". */
  shortLabel: string;
}

/** Which share `shareInfo` explains; without `quarter`, the one of the year. */
export interface YearGridShareTarget {
  /** The key of the area whose line holds the share; left out in the line of every area. */
  area?: string;
  /** The place of the quarter, from 0. */
  quarter?: number;
}

export interface YearGridLabels {
  /** Read in a cell with nothing expected, such as "Nothing expected". */
  empty: string;
  /** Not used: the half-year is told in the detail of the quarter. */
  halfYear?: string;
  /** The header of the objectives, read and not shown, such as "Objective". */
  objective: string;
  /** The header of the line of shares, such as "Quarter total"; needed with the shares. */
  share?: string;
  /** Each state in one or two words, such as "Reached" or "In progress", for the legend. */
  states: Record<YearGridState, string>;
  /** The header of the last column, such as "Total"; without it the column does not show. */
  total?: string;
}

export interface YearGridProps {
  /** With `title`: the controls of the table beside it, such as Filter. */
  action?: ReactNode;
  /** The life areas, in the order they show. */
  areas: readonly YearGridArea[];
  /** Names the table, such as "Objectives of 2027 by quarter"; read, not shown. */
  caption: string;
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /** The text of the button that closes every area, such as "Collapse all"; with `title`. */
  collapseAllLabel?: string;
  /** The areas that start open, by `key`; all of them by default. */
  defaultOpenKeys?: readonly string[];
  /** With `title`: one short line under it that says what the table shows. */
  description?: string;
  /** The text of the button that opens every area, such as "Expand all"; with `title`. */
  expandAllLabel?: string;
  /** With `title`: the filters that narrow the objectives now, as removable chips under it. */
  filters?: readonly SectionFilter[];
  /** Names the list of filters, such as "Active filters"; needed with `filters`. */
  filtersLabel?: string;
  /** Explains the table: an info button in its top start corner opens it in a Popover. */
  info?: InfoPopoverProps;
  /** Every text of the grid itself, passed by the product in its language. */
  labels: YearGridLabels;
  /** Names each mark of the cells under the table, with `labels.states` and `labels.empty`. */
  legend?: boolean;
  /** The BCP 47 locale of the percentages, such as `es-CO`; the browser's by default. */
  locale?: string;
  /** Runs when an area opens or closes, once for each one. */
  onOpenChange?: (key: string, open: boolean) => void;
  /** The open areas, when the product keeps them. */
  openKeys?: readonly string[];
  /** The four quarters of the year, in order. */
  quarters: readonly YearGridQuarter[];
  /**
   * The detail of a share: when it returns something, the share is a button named by its `label`
   * and the figure, with its `hint` in a Tooltip.
   */
  shareInfo?: (share: YearGridShareTarget) => YearGridDetail | undefined;
  /** What the table holds, such as "Objectives of 2027"; an `h2` over the card. */
  title?: string;
  /** The share of the year of every objective. */
  total?: YearGridShare;
}

/** The marks of the WeekTable that say the same: done, missed, under way and still to come. */
const marks: Record<Exclude<YearGridState, 'locked'>, StatusControlStatus> = {
  missed: 'missed',
  open: 'in-progress',
  reached: 'goal-met',
};
// From the best result to the quarter with nothing in it.
const legendKeys = ['reached', 'open', 'missed', 'locked', 'empty'] as const;

/** The mark of a state; the words beside it, or its cell, name it. */
function Mark({ label, state }: { label: string; state: YearGridState | 'empty' }) {
  if (state === 'locked') return <WeekTableMark type="scheduled" label={label} size="sm" />;
  if (state === 'empty') return <WeekTableMark type="unscheduled" label={label} size="sm" />;
  return <StatusControl status={marks[state]} label={label} size="sm" />;
}

/** The one of the quarter itself, whether the product sends it alone, in a list or not at all. */
const cellOf = (cell: YearGridRow['cells'][number] | undefined): YearGridCell | undefined => {
  if (!cell) return undefined;
  return 'state' in cell ? cell : cell.find(({ halfYear }) => !halfYear);
};

const nameWidth = 'w-24 @tablet:w-60 @desktop:w-80';
// A phone gives each quarter the same width, so the table scrolls; from 768 px they share the rest.
const quarterWidth = 'w-24 @tablet:w-full';
const quarterPadding = 'px-0.5 @tablet:px-1.5 @desktop:px-2';
const nameClasses =
  "relative min-w-0 rounded-sm text-start text-xs font-medium text-fg no-underline line-clamp-2 break-words hover:text-fg hover:underline before:absolute before:-inset-y-3 before:inset-x-0 before:content-[''] @tablet:text-sm";

/** What is expected in a quarter: its mark over its value. */
function Cell({ cell, empty }: { cell: YearGridCell | undefined; empty: string }) {
  if (!cell) return <Mark state="empty" label={empty} />;
  const content = (
    <span aria-hidden="true" className="flex min-w-0 flex-col items-center gap-1">
      <Mark state={cell.state} label={cell.label} />
      {cell.value && (
        <Text
          as="span"
          variant="caption"
          className="line-clamp-2 max-w-full text-center break-words tabular-nums"
        >
          {cell.value}
        </Text>
      )}
    </span>
  );
  if (!cell.detail)
    return (
      <>
        {content}
        <VisuallyHidden>{cell.label}</VisuallyHidden>
      </>
    );
  return (
    <Tooltip content={cell.detail.hint} className="flex w-full">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={cell.label}
        onClick={cell.detail.onClick}
        className="flex min-h-tap w-full min-w-0 cursor-pointer flex-col items-center justify-center rounded-control p-1 hover:bg-surface-sunken"
      >
        {content}
      </button>
    </Tooltip>
  );
}

/**
 * The year of a vision in one table, drawn as the WeekTable: a row per objective, in the life areas
 * that open and close, and a column per quarter with the mark of its state over what it expects,
 * then the total of the year. Every share, of a quarter, an area or the year, paints its level,
 * from `heatmap-0` to `heatmap-4`; one still to come is blank and a quarter with nothing expected
 * shows a dash. The title opens the objective and the heading of a quarter that quarter; a cell
 * with `detail` and a share with `shareInfo` are buttons with a Tooltip that open their detail.
 * Below 768 px of its own width the table scrolls sideways inside its card and the names stay in
 * place.
 */
export function YearGrid({
  action,
  areas,
  caption,
  className,
  collapseAllLabel,
  defaultOpenKeys,
  description,
  expandAllLabel,
  filters,
  filtersLabel,
  info,
  labels,
  legend = false,
  locale,
  onOpenChange,
  openKeys,
  quarters,
  shareInfo,
  title,
  total,
}: YearGridProps) {
  const id = useId();
  const captionId = `${id}-caption`;
  const titleId = `${id}-title`;
  const sectionRef = useRef<HTMLElement>(null);
  const regionRef = useRef<HTMLDivElement>(null);
  const [ownKeys, setOwnKeys] = useState(() => defaultOpenKeys ?? areas.map((area) => area.key));
  const open = openKeys ?? ownKeys;
  const change = (keys: readonly string[], opens: boolean) => {
    if (!openKeys)
      setOwnKeys((before) => [
        ...before.filter((key) => !keys.includes(key)),
        ...(opens ? keys : []),
      ]);
    for (const key of keys) onOpenChange?.(key, opens);
  };
  const filled = areas.filter((area) => area.rows.length > 0);
  const folding = useSoftRows(
    regionRef,
    filled.map(({ key }) => ({ key, open: open.includes(key) })),
  );
  const anyOpen = filled.some(({ key }) => open.includes(key));
  const shared = total !== undefined || quarters.some(({ share }) => share !== undefined);

  const shareCells = (values: readonly (YearGridShare | undefined)[], area?: string) =>
    quarters.map((quarter, index) => (
      <td
        key={quarter.label}
        className={cn(quarterPadding, 'h-10 py-1 text-center text-xs font-semibold')}
      >
        <TableShare
          fill
          locale={locale}
          value={values[index]}
          detail={shareInfo?.({ ...(area ? { area } : {}), quarter: index })}
        />
      </td>
    ));
  const totalCell = (value: YearGridShare | undefined, area?: string) =>
    labels.total ? (
      <td className="py-1 pl-2 text-center text-caption font-semibold">
        <TableShare locale={locale} value={value} detail={shareInfo?.(area ? { area } : {})} />
      </td>
    ) : null;

  const renderRow = (row: YearGridRow, leaving: boolean) => (
    <tr key={row.id} inert={leaving}>
      <th
        scope="row"
        data-tree=""
        className={cn(stickyCell, 'pr-2 text-left font-normal', treeLine)}
      >
        <span
          data-fold=""
          className={cn('flex min-h-tap flex-col justify-center py-1', nameWidth, treeIndent)}
        >
          {cloneElement(
            row.link as ReactElement<{ children?: string; className?: string }>,
            { className: nameClasses },
            row.title,
          )}
          {row.note && (
            <span className="text-2xs text-fg-muted tabular-nums">
              <VisuallyHidden>, </VisuallyHidden>
              {row.note}
            </span>
          )}
        </span>
      </th>
      {quarters.map((quarter, index) => {
        const cell = cellOf(row.cells[index]);
        return (
          <td key={quarter.label} data-state={cell?.state ?? 'empty'} className={quarterPadding}>
            <span
              data-fold=""
              className={cn('mx-auto flex flex-col items-center py-1', quarterWidth)}
            >
              <Cell cell={cell} empty={labels.empty} />
            </span>
          </td>
        );
      })}
      {labels.total && (
        <td className="pl-2 text-center text-caption font-semibold text-fg tabular-nums">
          <span data-fold="" className="block py-1">
            {row.total === undefined
              ? null
              : new Intl.NumberFormat(locale, {
                  style: 'percent',
                  maximumFractionDigits: 0,
                }).format(row.total / 100)}
          </span>
        </td>
      )}
    </tr>
  );

  const card = (
    <Card padding="sm" className={cn('w-full min-w-0', title ? undefined : className)}>
      <div data-part="frame" className="@container relative min-w-0">
        {/* Over the empty corner of the header, which stays in place while the table scrolls. */}
        {info && (
          <div data-part="info" className="absolute start-0 top-0 z-2">
            <InfoPopover {...info} />
          </div>
        )}
        <div
          ref={regionRef}
          role="region"
          aria-labelledby={captionId}
          // Focusable so a keyboard can scroll the table sideways on a narrow screen.
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          className="relative overflow-x-auto scrollbar-brand rounded-control focus-visible:outline-(length:--mk-border-width-focus) focus-visible:outline-offset-(--mk-offset-focus) focus-visible:outline-action focus-visible:outline-solid"
        >
          <table className="w-full min-w-max border-collapse @tablet:min-w-full @tablet:table-fixed">
            <caption id={captionId} className="sr-only">
              {caption}
            </caption>
            <thead>
              <tr>
                <th scope="col" className={cn(stickyCell, 'pr-2')}>
                  <span className={cn('block', nameWidth)}>
                    <VisuallyHidden>{labels.objective}</VisuallyHidden>
                  </span>
                </th>
                {quarters.map((quarter) => (
                  <th
                    key={quarter.label}
                    scope="col"
                    aria-current={quarter.current ? 'date' : undefined}
                    className={cn(quarterPadding, 'pb-1 text-center font-normal')}
                  >
                    <span
                      className={cn(
                        'mx-auto flex flex-col items-center rounded-control pb-1',
                        quarterWidth,
                        quarter.current && 'bg-action-subtle',
                      )}
                    >
                      <Link asChild variant="standalone">
                        {cloneElement(
                          quarter.link as ReactElement<{
                            'aria-label'?: string;
                            children?: string;
                          }>,
                          { 'aria-label': `${quarter.shortLabel}, ${quarter.label}` },
                          quarter.shortLabel,
                        )}
                      </Link>
                      <span
                        className={cn('text-2xs', quarter.current ? 'text-fg' : 'text-fg-muted')}
                      >
                        {quarter.count}
                      </span>
                    </span>
                  </th>
                ))}
                {labels.total && (
                  <th
                    scope="col"
                    className="pb-1 pl-2 text-center text-2xs font-semibold text-fg-muted @tablet:w-20"
                  >
                    {labels.total}
                  </th>
                )}
              </tr>
            </thead>
            {shared && (
              <tbody data-part="shares">
                <tr>
                  <th
                    scope="row"
                    className={cn(
                      stickyCell,
                      'py-1 pr-2 text-left text-xs font-semibold text-fg-muted',
                    )}
                  >
                    <span className={cn('block', nameWidth)}>{labels.share}</span>
                  </th>
                  {shareCells(quarters.map(({ share }) => share))}
                  {totalCell(total)}
                </tr>
              </tbody>
            )}
            {filled.map((area) => {
              const isOpen = open.includes(area.key);
              const leaving = !isOpen && folding.includes(area.key);
              const nameId = `${id}-${area.key}`;
              return (
                <tbody
                  key={area.key}
                  aria-labelledby={nameId}
                  data-area={area.key}
                  data-group={area.key}
                >
                  <tr className="border-t border-border">
                    <th
                      scope="rowgroup"
                      className={cn(stickyCell, 'py-1 pr-2 text-left font-normal')}
                    >
                      <span className={cn('flex min-h-tap items-center gap-2', nameWidth)}>
                        <CategoryDot color={area.color} />
                        <span className="flex min-w-0 grow flex-col">
                          <h3 className="m-0 flex min-w-0">
                            <button
                              type="button"
                              aria-expanded={isOpen}
                              onClick={() => change([area.key], !isOpen)}
                              // Its target is the whole cell.
                              className="min-w-0 cursor-pointer rounded-sm text-start text-xs font-semibold break-words text-fg after:absolute after:inset-0 after:content-[''] @tablet:text-sm"
                            >
                              <span id={nameId}>{area.label}</span>
                            </button>
                          </h3>
                          {area.summary && (
                            <span className="text-2xs text-fg-muted tabular-nums">
                              <VisuallyHidden>, </VisuallyHidden>
                              {area.summary}
                            </span>
                          )}
                        </span>
                        <Icon
                          icon={ChevronDown}
                          tone="muted"
                          className={cn('transition-control', isOpen && 'rotate-180')}
                        />
                      </span>
                    </th>
                    {shareCells(area.shares ?? [], area.key)}
                    {totalCell(area.total, area.key)}
                  </tr>
                  {(isOpen || leaving) && area.rows.map((row) => renderRow(row, leaving))}
                </tbody>
              );
            })}
          </table>
        </div>
        {legend && (
          <ul
            data-part="legend"
            className="m-0 mt-3 flex list-none flex-wrap gap-x-4 gap-y-2 border-t border-border p-0 pt-3"
          >
            {legendKeys.map((key) => {
              const name = key === 'empty' ? labels.empty : labels.states[key];
              return (
                <li key={key} className="flex items-center gap-2">
                  {/* The text beside the mark names it, so the mark itself is not read. */}
                  <span aria-hidden="true" className="inline-flex">
                    <Mark state={key} label={name} />
                  </span>
                  <span className="text-xs text-fg-muted">{name}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
  if (!title) return card;

  return (
    <section
      ref={sectionRef}
      tabIndex={-1}
      aria-labelledby={titleId}
      className={cn('flex min-w-0 flex-col gap-3', className)}
    >
      <SectionHeader
        title={title}
        description={description}
        titleId={titleId}
        filters={filters}
        filtersLabel={filtersLabel}
        sectionRef={sectionRef}
      >
        {(filled.length > 1 || action) && (
          <>
            {filled.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-describedby={titleId}
                onClick={() =>
                  change(
                    filled.map(({ key }) => key).filter((key) => open.includes(key) === anyOpen),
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
      {card}
    </section>
  );
}
