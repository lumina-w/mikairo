import { CircleAlert } from 'lucide-react';
import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { Icon } from '@/components/atoms/icon/icon';
import { cn } from '@/lib/cn';

/** The fill of a bar: `achievement` at 100 %, `success` from 70 % and `warning` below that. */
export type BarListTone = 'achievement' | 'success' | 'warning';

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
   * The group's result in words, such as "Failed", read in the data table's status column when
   * the list has a `statusHeader`.
   */
  statusLabel?: string;
  /**
   * The fill, when the product's rule differs from the percentage, such as a failed group at 92 %.
   * Without it the percentage picks it: `achievement` at 100, `success` from 70, `warning` below.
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
  /** The header of the data table's column of names, such as "Branch". */
  nameHeader: string;
  /** The header of a status column in the data table, such as "Result"; without it, no column. */
  statusHeader?: string;
  /** The header of the data table's column of percentages, such as "Compliance". */
  valueHeader: string;
}

const toneClasses: Record<BarListTone, string> = {
  achievement: 'bg-achievement',
  success: 'bg-success',
  warning: 'bg-warning',
};

const levelClasses: Record<BarListLevel, string> = { 0: '', 1: 'ps-4', 2: 'ps-8' };

const toneFor = (value: number): BarListTone =>
  value >= 100 ? 'achievement' : value >= 70 ? 'success' : 'warning';

/**
 * A static chart of percentages, one bar per group, such as the compliance of every branch of the
 * tree in a report. Each row shows the name, the percentage and a bar on the `track`, filled in
 * `achievement` at 100 %, `success` from 70 % and `warning` below, with an alert icon at risk. The
 * drawing is hidden from assistive technology, which reads a visually hidden table of the same
 * data instead. It takes no focus. With no items it renders nothing.
 */
export function BarList({
  className,
  items,
  label,
  locale,
  nameHeader,
  statusHeader,
  valueHeader,
}: BarListProps) {
  if (items.length === 0) return null;
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  const rows = items.map((item) => {
    const value = Number.isFinite(item.value) ? Math.max(item.value, 0) : 0;
    return {
      ...item,
      text: percent.format(value / 100),
      tone: item.tone ?? toneFor(value),
      width: `${Math.min(value, 100)}%`,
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
              <span className="shrink-0 text-xs text-fg-muted tabular-nums">{row.text}</span>
            </div>
            <div className="h-(--mk-size-progress-track) w-full rounded-full bg-track forced-colors:border forced-colors:border-[CanvasText]">
              <div
                data-part="fill"
                className={cn(
                  'h-full rounded-full forced-colors:bg-[CanvasText]',
                  toneClasses[row.tone],
                )}
                style={{ width: row.width }}
              />
            </div>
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
              {statusHeader && <th scope="col">{statusHeader}</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row">{row.label}</th>
                <td>{row.text}</td>
                {statusHeader && <td>{row.statusLabel}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
