import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { heatmapLevel } from '@/components/organisms/heatmap/heatmap';
import { cn } from '@/lib/cn';
import { heatClasses } from '@/lib/heat';

/** What a share or a cell of a table opens: a dialog of the product. */
export interface TableDetail {
  /** One short sentence for its Tooltip, such as "$600 of $4,000. Ends on 31 March". */
  hint: string;
  /** Names the button, such as "Money, first quarter"; a share adds its figure. */
  label: string;
  /** Opens the detail. */
  onClick: () => void;
}

export interface TableShareProps {
  detail?: TableDetail | undefined;
  /** As wide as its column, as the shares of the periods; the totals take their own width. */
  fill?: boolean;
  locale?: string | undefined;
  /** From 0 to 100; or why the cell is blank, read and never shown. */
  value: number | string | undefined;
}

/** A share on the fill of its level, a button with its hint when it has a detail. */
export function TableShare({ detail, fill = false, locale, value }: TableShareProps) {
  if (value === undefined) return null;
  if (typeof value === 'string') return <VisuallyHidden>{value}</VisuallyHidden>;
  const figure = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 0,
  }).format(value / 100);
  const level = heatmapLevel(value / 100);
  const box = cn(
    'h-8 min-w-tap items-center justify-center rounded-control tabular-nums forced-colors:border forced-colors:border-[CanvasText]',
    fill ? 'mx-auto flex w-full px-1' : 'inline-flex px-1.5',
    heatClasses[level],
  );
  if (!detail)
    return (
      <span data-level={level} className={box}>
        {figure}
      </span>
    );
  return (
    <Tooltip content={detail.hint} className={fill ? 'flex w-full' : undefined}>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`${detail.label}, ${figure}`}
        data-level={level}
        onClick={detail.onClick}
        // The target reaches 44 px without making the row taller.
        className={cn(
          box,
          "relative cursor-pointer before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-[''] hover:underline",
        )}
      >
        {figure}
      </button>
    </Tooltip>
  );
}

/** The first column, which stays in place while the table scrolls sideways. */
export const stickyCell = 'sticky left-0 z-1 bg-surface';

/** The line an open group hangs its rows from, which every first cell continues. */
export const treeLine =
  "before:absolute before:inset-y-0 before:start-1 before:border-s before:border-border-control before:content-[''] @tablet:before:start-3.5";
export const treeIndent = 'ps-3.5 @tablet:ps-7.5';
