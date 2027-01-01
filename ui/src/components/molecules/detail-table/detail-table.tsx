import { type ReactNode, useId } from 'react';
import { type CategoryColor, CategoryDot } from '@/components/atoms/category-dot/category-dot';
import { Chip } from '@/components/atoms/chip/chip';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type DetailTableLayout = 'columns' | 'rows';
export type DetailTableSize = 'sm' | 'md';

export interface DetailTableColumn {
  /** Where the header and the cells of the column sit across it. */
  align?: 'start' | 'center' | 'end';
  /** A few words under the header in the `columns` layout, such as "3 habits". */
  detail?: string;
  /** The header of the column, one to three words, such as "What it means". */
  header: string;
  /** The key of the column in the `cells` of each row. */
  id: string;
  /** Keeps the column at the start of a stacked row, beside its other cells, such as an icon. */
  lead?: boolean;
  /** An icon before the header in the `columns` layout; it is not read, the header names it. */
  mark?: ReactNode;
  /** The weight of the column: `muted` for an explanation, `strong` for a name. */
  tone?: 'default' | 'muted' | 'strong';
  /**
   * The width of the column in the table: `fit` for its longest text on one line, `narrow` (96 px)
   * or `medium` (144 px). Leave it out in the column that takes the rest.
   */
  width?: 'fit' | 'narrow' | 'medium';
}

export interface DetailTableListItem {
  /** Draws the dot of this category colour before the name. */
  color?: CategoryColor;
  /** Unique in its list. */
  id: string;
  /**
   * A few words in grey, such as "Pending" or "5 of 7": after the name, or under it in the
   * `columns` layout.
   */
  note?: string;
  /** Runs when the person presses the name, a button 44 px high then, such as to open its detail. */
  onSelect?: () => void;
  /** The name, such as the one of a habit. */
  text: string;
}

/** A cell with several names: one under another, in two columns when the cell has room. */
export interface DetailTableList {
  items: readonly DetailTableListItem[];
}

/** Names that hang from what they belong to, such as the habits of a category. */
export interface DetailTableGroup {
  /** Unique in its cell. */
  id: string;
  items: readonly DetailTableListItem[];
  /** What the names belong to, such as "Health", shown in a static chip. */
  label: string;
}

/** A cell with its names in groups, each joined to its chip by a line. */
export interface DetailTableGroups {
  groups: readonly DetailTableGroup[];
}

export type DetailTableCell = ReactNode | DetailTableList | DetailTableGroups;

export interface DetailTableRow {
  /** What each column holds, by the `id` of the column. */
  cells: Record<string, DetailTableCell>;
  /** Unique among the rows. */
  id: string;
}

export interface DetailTableProps {
  /** Names the table, such as "Read: minimum 10, goal 20 pages". */
  caption: string;
  /** Extra classes for layout, such as a margin; never a colour or a size. */
  className?: string;
  /**
   * Two to five columns, from the start; the first one heads each row, except in the `columns`
   * layout.
   */
  columns: readonly DetailTableColumn[];
  /**
   * `rows` heads each row with its first cell. `columns` compares results side by side in one row:
   * every column has the same width and its own `mark` and `detail`, and below 768 px of its own
   * width each one goes under the other, with its header. There, `align`, `lead`, `tone`, `width`
   * and `total` do nothing.
   */
  layout?: DetailTableLayout;
  /** The rows, in the order they show. */
  rows: readonly DetailTableRow[];
  /** Shows the `caption` over the table; left out, it is only read. */
  showCaption?: boolean;
  /** The space of the rows and their text: `sm` for an explanation, `md` for the body of a dialog. */
  size?: DetailTableSize;
  /** A last row that adds up the others, set apart from them. */
  total?: DetailTableRow;
}

const alignClasses = {
  center: '@regular:text-center',
  end: '@regular:text-end',
  start: '',
};

const toneClasses = {
  default: 'text-fg',
  muted: 'text-fg-muted',
  strong: 'font-semibold text-fg',
};

const widthClasses = {
  fit: '@regular:w-px @regular:whitespace-nowrap',
  medium: '@regular:w-36',
  narrow: '@regular:w-24',
};

const sizeClasses: Record<DetailTableSize, { cell: string; row: string; text: string }> = {
  md: { cell: '@regular:px-4 @regular:py-3', row: 'px-4 py-3', text: 'text-sm' },
  sm: { cell: '@regular:px-3 @regular:py-1.5', row: 'px-3 py-2', text: 'text-xs' },
};

const isList = (cell: DetailTableCell): cell is DetailTableList =>
  typeof cell === 'object' && cell !== null && 'items' in cell;

const isGroups = (cell: DetailTableCell): cell is DetailTableGroups =>
  typeof cell === 'object' && cell !== null && 'groups' in cell;

function Item({
  className,
  item: { color, note, onSelect, text },
  noteBelow,
}: {
  className?: string;
  item: DetailTableListItem;
  noteBelow: boolean;
}) {
  const noteText = note && (
    <span className={cn('text-fg-muted', noteBelow && 'block text-xs')}>{` ${note}`}</span>
  );
  if (!color && !onSelect)
    return (
      <li className={cn('min-w-0 break-words', className)}>
        {text}
        {noteText}
      </li>
    );
  return (
    <li className={cn('flex min-w-0 items-center gap-2', className)}>
      {color && <CategoryDot color={color} />}
      {onSelect ? (
        <button
          type="button"
          onClick={onSelect}
          className="group min-h-tap min-w-0 flex-1 cursor-pointer rounded-sm text-start wrap-anywhere"
        >
          <span className="group-hover:underline">{text}</span>
          {noteText}
        </button>
      ) : (
        <span className="min-w-0 wrap-anywhere">
          {text}
          {noteText}
        </span>
      )}
    </li>
  );
}

/** A name that is a button brings its own height, so its list needs no gap. */
const listGap = (items: readonly DetailTableListItem[]) =>
  items.some(({ onSelect }) => onSelect) ? 'gap-y-0' : 'gap-y-2';

function Cell({ cell, inColumn = false }: { cell: DetailTableCell; inColumn?: boolean }) {
  if (isGroups(cell))
    return (
      <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0">
        {cell.groups.map(({ id, items, label }) => (
          <li key={id} className="min-w-0">
            {/* A chip never wraps on its own; here a long name has to stay in its column. */}
            <Chip
              kind="static"
              className="h-auto min-h-control-sm max-w-full shrink py-1 wrap-anywhere whitespace-normal"
            >
              {label}
            </Chip>
            <ul
              className={cn(
                'ms-3.5 me-0 mt-2 mb-0 grid list-none grid-cols-1 border-s border-border-control py-0 ps-4 pe-0',
                listGap(items),
              )}
            >
              {items.map((item) => (
                <Item
                  key={item.id}
                  item={item}
                  noteBelow={inColumn}
                  className="relative before:absolute before:-start-4 before:top-1/2 before:w-3 before:border-t before:border-border-control before:content-['']"
                />
              ))}
            </ul>
          </li>
        ))}
      </ul>
    );
  if (!isList(cell)) return <>{cell}</>;
  return (
    // The room of the cell, not of the table, decides the columns of its list.
    <div className="@container">
      <ul
        className={cn(
          'm-0 grid list-none grid-cols-1 gap-x-4 gap-y-1 p-0 @compact:grid-cols-2',
          inColumn && listGap(cell.items),
        )}
      >
        {cell.items.map((item) => (
          <Item key={item.id} item={item} noteBelow={inColumn} />
        ))}
      </ul>
    </div>
  );
}

const columnPadding: Record<DetailTableSize, string> = { md: 'px-4 py-3', sm: 'px-3 py-2' };

function ColumnHeading({ column: { detail, header, mark } }: { column: DetailTableColumn }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      {mark && (
        <span aria-hidden="true" className="inline-flex shrink-0">
          {mark}
        </span>
      )}
      <span className="flex min-w-0 flex-col wrap-anywhere">
        <span className="font-semibold text-fg">{header}</span>
        {detail && <span className="text-xs font-normal text-fg-muted">{` ${detail}`}</span>}
      </span>
    </span>
  );
}

/** The `columns` layout: one result per column, or one under another when they do not fit. */
function ColumnsTable({
  captionId,
  columns,
  rows,
  size,
}: Pick<DetailTableProps, 'columns' | 'rows'> & { captionId: string; size: DetailTableSize }) {
  return (
    <table
      role="table"
      aria-labelledby={captionId}
      data-layout="columns"
      data-size={size}
      className={cn(
        'block w-full border-collapse @tablet:table @tablet:table-fixed',
        sizeClasses[size].text,
      )}
    >
      <thead role="rowgroup" className="sr-only @tablet:not-sr-only @tablet:table-header-group">
        <tr role="row" className="bg-surface-sunken">
          {columns.map((column) => (
            <th
              key={column.id}
              role="columnheader"
              scope="col"
              className={cn(
                'text-start align-top @tablet:not-first:border-s @tablet:not-first:border-border',
                columnPadding[size],
              )}
            >
              <ColumnHeading column={column} />
            </th>
          ))}
        </tr>
      </thead>
      <tbody
        role="rowgroup"
        className="block @tablet:table-row-group @tablet:border-t @tablet:border-border"
      >
        {rows.map(({ cells, id }) => (
          <tr key={id} role="row" className="grid grid-cols-1 @tablet:table-row">
            {columns.map((column) => (
              <td
                key={column.id}
                role="cell"
                className={cn(
                  'min-w-0 border-border text-start align-top text-fg not-first:border-t @tablet:not-first:border-s @tablet:not-first:border-t-0',
                  columnPadding[size],
                )}
              >
                {/* Stacked, the headers are only read, so each column shows its own here. */}
                <div aria-hidden="true" className="mb-3 @tablet:hidden">
                  <ColumnHeading column={column} />
                </div>
                <Cell cell={cells[column.id]} inColumn />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * A small table that explains or breaks down something in a popover or a dialog: each row starts
 * with what it is about, and a cell can hold a list of names. Below 480 px of its own width each
 * row stacks its cells, so it never scrolls sideways; the table keeps its roles. In the `columns`
 * layout each column is a result of the same width, stacked below 768 px.
 */
export function DetailTable({
  caption,
  className,
  columns,
  layout = 'rows',
  rows,
  showCaption = false,
  size = 'sm',
  total,
}: DetailTableProps) {
  const captionId = useId();
  const sizes = sizeClasses[size];
  const hasLead = columns.some(({ lead }) => lead);

  const renderRow = ({ cells, id }: DetailTableRow, summary = false) => (
    <tr
      key={id}
      role="row"
      className={cn(
        'grid gap-y-0.5 @regular:table-row',
        hasLead && 'grid-cols-[auto_minmax(0,1fr)] gap-x-3',
        sizes.row,
        summary ? 'bg-surface-sunken' : 'not-first:border-t not-first:border-border',
      )}
    >
      {columns.map(({ align = 'start', id: column, lead, tone = 'default', width }, index) => {
        const classes = cn(
          'min-w-0 text-start align-middle font-normal',
          sizes.cell,
          alignClasses[align],
          toneClasses[tone],
          width && widthClasses[width],
          hasLead && (lead ? 'col-start-1 self-center' : 'col-start-2'),
          summary && 'font-semibold',
        );
        const content = <Cell cell={cells[column]} />;
        // A stacked row lays its lead cell beside every other one.
        const style = lead ? { gridRow: `1 / span ${String(columns.length - 1)}` } : undefined;
        return index === 0 ? (
          <th key={column} role="rowheader" scope="row" className={classes} style={style}>
            {content}
          </th>
        ) : (
          <td key={column} role="cell" className={classes} style={style}>
            {content}
          </td>
        );
      })}
    </tr>
  );

  return (
    <div className={cn('@container flex min-w-0 flex-col gap-2', className)}>
      <Text as="p" id={captionId} variant="label" className={showCaption ? undefined : 'sr-only'}>
        {caption}
      </Text>
      <div className="overflow-hidden rounded-control border border-border">
        {layout === 'columns' ? (
          <ColumnsTable captionId={captionId} columns={columns} rows={rows} size={size} />
        ) : (
          <table
            role="table"
            aria-labelledby={captionId}
            data-size={size}
            className={cn('block w-full border-collapse @regular:table', sizes.text)}
          >
            <thead
              role="rowgroup"
              className="sr-only @regular:not-sr-only @regular:table-header-group"
            >
              <tr role="row" className="bg-surface-sunken">
                {columns.map(({ align = 'start', header, id, width }) => (
                  <th
                    key={id}
                    role="columnheader"
                    scope="col"
                    className={cn(
                      'text-start text-2xs font-semibold text-fg-muted',
                      sizes.cell,
                      alignClasses[align],
                      width && widthClasses[width],
                    )}
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody
              role="rowgroup"
              className="block @regular:table-row-group @regular:border-t @regular:border-border"
            >
              {rows.map((row) => renderRow(row))}
            </tbody>
            {total && (
              <tfoot
                role="rowgroup"
                className="block border-t border-border @regular:table-footer-group"
              >
                {renderRow(total, true)}
              </tfoot>
            )}
          </table>
        )}
      </div>
    </div>
  );
}
