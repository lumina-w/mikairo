import { CircleAlert, CircleX } from 'lucide-react';
import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { Icon } from '@/components/atoms/icon/icon';
import { cn } from '@/lib/cn';
import { MarkedBar } from '@/lib/marked-bar';

/**
 * The fill of a bar: `achievement` at 100 %, `success` from the minimum, or 70 % with none, and
 * below it `danger` in a `closed` period and `warning` otherwise.
 */
export type BarListTone = 'achievement' | 'danger' | 'success' | 'warning';

/** Whether the period of the figures is over, so a group under its minimum can no longer reach it. */
export type BarListPeriod = 'closed' | 'open';

/** How deep a row sits in the tree: `0` an area, `1` a category, `2` a subcategory. */
export type BarListLevel = 0 | 1 | 2;

/** One row of the list: a group of habits, such as a branch of the tree, with its percentage. */
export interface BarListItem {
  /** The category colour of a branch, by name, such as `teal`: a decorative dot before the name. */
  color?: CategoryColor;
  /** A stable key, such as the group's `kind` and `key` joined. */
  id: string;
  /** The name of the group, passed by the product, such as "Health". */
  label: string;
  /** How deep the row sits in the tree, indented 16 px per level; `0` by default. */
  level?: BarListLevel;
  /**
   * The percentage the group needs, from 0 to 100, worked out by the product's rules: a marker on
   * the bar, a figure beside the value when the list has a `minimumHeader`, and the point where
   * the fill turns from `warning` to `success`.
   */
  minimum?: number;
  /** A short second line under the bar, such as "5 of 7 at the target". */
  note?: string;
  /**
   * The group's result in words, such as "Failed", read in the data table's status column when
   * the list has a `statusHeader`.
   */
  statusLabel?: string;
  /**
   * The fill, when the product's rule differs from the percentage, such as a failed group at 92 %.
   * Without it the percentage picks it: `achievement` at 100, `success` from the `minimum`, or 70
   * with none, and below it `danger` or `warning` by the list's `period`.
   */
  tone?: BarListTone;
  /** The percentage, from 0 to 100, such as the group's `compliance_pct` or `average_pct`. */
  value: number;
}

export interface BarListProps {
  /** Extra classes for layout, such as a width or a margin; never to restyle the list. */
  className?: string;
  /** The rows, in the order they show, such as the tree order of the branches. */
  items: readonly BarListItem[];
  /** What the chart shows, such as "Compliance by branch"; the caption of its data table. */
  label: string;
  /** The BCP 47 locale the percentages are formatted in with `Intl.NumberFormat`, such as `es-CO`. */
  locale: string;
  /**
   * The word for the minimum, such as "Minimum": before its figure in each row that has one, and
   * the header of its column in the data table. Pass it whenever an item has a `minimum`.
   */
  minimumHeader?: string;
  /** The header of the data table's column of names, such as "Branch". */
  nameHeader: string;
  /** The header of a column with each item's `note` in the data table; pass it whenever one has it. */
  noteHeader?: string;
  /**
   * `closed` fills the rows under their minimum in `danger`, since nothing can change them; `open`,
   * as without it, keeps them in `warning`.
   */
  period?: BarListPeriod;
  /** The header of a status column in the data table, such as "Result"; without it, no column. */
  statusHeader?: string;
  /** The header of the data table's column of percentages, such as "Compliance". */
  valueHeader: string;
}

const levelClasses: Record<BarListLevel, string> = { 0: '', 1: 'ps-4', 2: 'ps-8' };

const toneFor = (value: number, minimum = 70, period?: BarListPeriod): BarListTone => {
  if (value >= 100) return 'achievement';
  if (value >= minimum) return 'success';
  return period === 'closed' ? 'danger' : 'warning';
};

/**
 * A static chart of percentages, one bar per group, such as the compliance of every branch of the
 * tree in a report. Each row shows the name, the percentage and a bar on the `track`, filled in
 * `achievement` at 100 %, `success` from 70 % and `warning` below, with an alert icon at risk; in a
 * `closed` period the rows below are `danger`, with a cross. An item's `minimum` takes the place of
 * the 70 % and is marked on its bar. The
 * drawing is hidden from assistive technology, which reads a visually hidden table of the same
 * data instead. It takes no focus. With no items it renders nothing.
 */
export function BarList({
  className,
  items,
  label,
  locale,
  minimumHeader,
  nameHeader,
  noteHeader,
  period,
  statusHeader,
  valueHeader,
}: BarListProps) {
  if (items.length === 0) return null;
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  const rows = items.map((item) => {
    const value = Number.isFinite(item.value) ? Math.max(item.value, 0) : 0;
    return {
      ...item,
      value,
      text: percent.format(value / 100),
      minimumText: item.minimum === undefined ? '' : percent.format(item.minimum / 100),
      tone: item.tone ?? toneFor(value, item.minimum, period),
    };
  });

  return (
    <div className={cn('flex flex-col', className)}>
      <ul aria-hidden="true" className="m-0 flex list-none flex-col gap-3 p-0">
        {rows.map((row) => (
          <li
            key={row.id}
            data-tone={row.tone}
            className={cn('flex flex-col gap-1.5', levelClasses[row.level ?? 0])}
          >
            <div className="flex items-center gap-2">
              {row.color && <CategoryDot color={row.color} />}
              <span className="min-w-0 flex-1 truncate text-xs font-(weight:--mk-font-weight-medium) text-fg">
                {row.label}
              </span>
              {row.tone === 'warning' && (
                <Icon icon={CircleAlert} size="xs" tone="warning" className="shrink-0" />
              )}
              {row.tone === 'danger' && (
                <Icon icon={CircleX} size="xs" tone="danger" className="shrink-0" />
              )}
              <span className="shrink-0 text-xs text-fg-muted tabular-nums">
                {row.text}
                {minimumHeader && row.minimumText && ` · ${minimumHeader} ${row.minimumText}`}
              </span>
            </div>
            <MarkedBar mark={row.minimum} tone={row.tone} value={row.value} />
            {row.note && (
              <span data-part="note" className="text-xs text-fg-muted tabular-nums">
                {row.note}
              </span>
            )}
          </li>
        ))}
      </ul>
      {/* A table ignores a 1 px width, so the box that hides it is a div: a long name never widens the page. */}
      <div className="sr-only">
        <table>
          <caption>{label}</caption>
          <thead>
            <tr>
              <th scope="col">{nameHeader}</th>
              <th scope="col">{valueHeader}</th>
              {minimumHeader && <th scope="col">{minimumHeader}</th>}
              {noteHeader && <th scope="col">{noteHeader}</th>}
              {statusHeader && <th scope="col">{statusHeader}</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row">{row.label}</th>
                <td>{row.text}</td>
                {minimumHeader && <td>{row.minimumText}</td>}
                {noteHeader && <td>{row.note}</td>}
                {statusHeader && <td>{row.statusLabel}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
