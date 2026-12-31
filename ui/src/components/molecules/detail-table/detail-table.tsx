import { type ReactNode, useId } from 'react';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type DetailTableSize = 'sm' | 'md';

export interface DetailTableColumn {
  /** Where the header and the cells of the column sit across it. */
  align?: 'start' | 'center' | 'end';
  /** The header of the column, one to three words, such as "What it means". */
  header: string;
  /** The key of the column in the `cells` of each row. */
  id: string;
  /** Keeps the column at the start of a stacked row, beside its other cells, such as an icon. */
  lead?: boolean;
  /** The weight of the column: `muted` for an explanation, `strong` for a name. */
  tone?: 'default' | 'muted' | 'strong';
  /**
   * The width of the column in the table: `fit` for its longest text on one line, `narrow` (96 px)
   * or `medium` (144 px). Leave it out in the column that takes the rest.
   */
  width?: 'fit' | 'narrow' | 'medium';
}

export interface DetailTableListItem {
  /** Unique in its list. */
  id: string;
  /** A few words after the name, in grey, such as "Pending" or "5 of 7". */
  note?: string;
  /** The name, such as the one of a habit. */
  text: string;
}

/** A cell with several names: one under another, in two columns when the cell has room. */
export interface DetailTableList {
  items: readonly DetailTableListItem[];
}

export type DetailTableCell = ReactNode | DetailTableList;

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
  /** Two to five columns, from the start; the first one heads each row. */
  columns: readonly DetailTableColumn[];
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

function Cell({ cell }: { cell: DetailTableCell }) {
  if (!isList(cell)) return <>{cell}</>;
  return (
    // The room of the cell, not of the table, decides the columns of its list.
    <div className="@container">
      <ul className="m-0 grid list-none grid-cols-1 gap-x-4 gap-y-1 p-0 @compact:grid-cols-2">
        {cell.items.map(({ id, note, text }) => (
          <li key={id} className="min-w-0 break-words">
            {text}
            {note && <span className="text-fg-muted">{` ${note}`}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * A small table that explains or breaks down something in a popover or a dialog: each row starts
 * with what it is about, and a cell can hold a list of names. Below 480 px of its own width each
 * row stacks its cells, so it never scrolls sideways; the table keeps its roles.
 */
export function DetailTable({
  caption,
  className,
  columns,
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
      </div>
    </div>
  );
}
