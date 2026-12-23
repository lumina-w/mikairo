import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { cn } from '@/lib/cn';

/** One row of the chart: a calendar habit or a group, with its focused and scheduled time. */
export interface PlannedVsLoggedItem {
  /** The category colour of the habit, by name, such as `teal`: a decorative dot before the name. */
  color?: CategoryColor;
  /** The minutes focused in the period (`focused_minutes`), past manual minutes included. */
  focusedMinutes: number;
  /** A stable key, such as the habit's id. */
  id: string;
  /** The name of the habit or the group, passed by the product, such as "Deep work". */
  label: string;
  /** The minutes its series scheduled in the period (`scheduled_minutes`). */
  scheduledMinutes: number;
}

export interface PlannedVsLoggedProps {
  /** Extra classes for layout, such as a width or a margin; never to restyle the chart. */
  className?: string;
  /** The words of the focused time, such as "Focused": the legend and a data table header. */
  focusedLabel: string;
  /**
   * Formats a number of minutes, when the product wants its own words, such as "3 h 20 min".
   * Without it, under an hour reads in minutes and from an hour in hours with one decimal, with
   * `Intl.NumberFormat` in `locale`.
   */
  formatMinutes?: (minutes: number) => string;
  /** The rows, in the order they show. */
  items: readonly PlannedVsLoggedItem[];
  /** What the chart shows, such as "Focused against scheduled time"; the caption of its data table. */
  label: string;
  /** The BCP 47 locale the times are formatted in, such as `es-CO`. */
  locale: string;
  /** The header of the data table's column of names, such as "Habit". */
  nameHeader: string;
  /** The words of the scheduled time, such as "Scheduled": the legend and a data table header. */
  scheduledLabel: string;
  /**
   * The line beside each name from the formatted times, such as
   * `(focused, scheduled) => \`${focused} of ${scheduled}\``.
   */
  valueText: (focused: string, scheduled: string) => string;
}

const minutesOf = (value: number) => (Number.isFinite(value) ? Math.max(value, 0) : 0);

const share = (part: number, whole: number) => (whole > 0 ? `${(part / whole) * 100}%` : '0%');

const swatch = 'inline-block h-2 w-4 shrink-0 rounded-full';
const plannedClasses =
  'border-(length:--mk-border-width-emphasis) border-dashed border-fg-subtle forced-colors:border-[CanvasText]';
const focusedClasses = 'bg-action forced-colors:bg-[CanvasText]';

/**
 * A static chart of time per calendar habit or group in a report: the scheduled minutes of its
 * series as a dashed outline bar and the focused minutes as a filled bar under it, on one scale
 * per row, so a habit that focused more than it scheduled shows the longer bar. A line beside the
 * name says both in words and a legend names the two bars. The drawing is hidden from assistive
 * technology, which reads a visually hidden table of the same data instead. It takes no focus.
 * With no items it renders nothing.
 */
export function PlannedVsLogged({
  className,
  focusedLabel,
  formatMinutes,
  items,
  label,
  locale,
  nameHeader,
  scheduledLabel,
  valueText,
}: PlannedVsLoggedProps) {
  if (items.length === 0) return null;
  const minuteFormat = new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: 'minute',
    unitDisplay: 'short',
    maximumFractionDigits: 0,
  });
  const hourFormat = new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: 'hour',
    unitDisplay: 'short',
    maximumFractionDigits: 1,
  });
  const format =
    formatMinutes ??
    ((minutes: number) =>
      minutes < 60 ? minuteFormat.format(minutes) : hourFormat.format(minutes / 60));
  const rows = items.map((item) => {
    const focused = minutesOf(item.focusedMinutes);
    const scheduled = minutesOf(item.scheduledMinutes);
    const scale = Math.max(focused, scheduled);
    return {
      ...item,
      focusedText: format(focused),
      focusedWidth: share(focused, scale),
      scheduled,
      scheduledText: format(scheduled),
      scheduledWidth: share(scheduled, scale),
    };
  });

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <div aria-hidden="true" className="flex flex-col gap-4">
        <ul className="m-0 flex list-none flex-col gap-4 p-0">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                {row.color && <CategoryDot color={row.color} />}
                <span className="min-w-0 flex-1 truncate text-xs font-(weight:--mk-font-weight-medium) text-fg">
                  {row.label}
                </span>
                <span className="shrink-0 text-xs text-fg-muted tabular-nums">
                  {valueText(row.focusedText, row.scheduledText)}
                </span>
              </div>
              {/* With nothing scheduled the dashed outline would still draw its border, so it is left out. */}
              {row.scheduled > 0 && (
                <div
                  data-part="scheduled"
                  className={cn('h-(--mk-size-progress-track) rounded-full', plannedClasses)}
                  style={{ width: row.scheduledWidth }}
                />
              )}
              <div
                data-part="focused"
                className={cn('h-(--mk-size-progress-track) rounded-full', focusedClasses)}
                style={{ width: row.focusedWidth }}
              />
            </li>
          ))}
        </ul>
        <div
          data-part="legend"
          className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted"
        >
          <span className="flex items-center gap-1.5">
            <span className={cn(swatch, plannedClasses)} />
            {scheduledLabel}
          </span>
          <span className="flex items-center gap-1.5">
            <span className={cn(swatch, focusedClasses)} />
            {focusedLabel}
          </span>
        </div>
      </div>
      {/* A table ignores its own 1 px width, so the hidden wrapper clips it. */}
      <div className="sr-only">
        <table>
          <caption>{label}</caption>
          <thead>
            <tr>
              <th scope="col">{nameHeader}</th>
              <th scope="col">{scheduledLabel}</th>
              <th scope="col">{focusedLabel}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row">{row.label}</th>
                <td>{row.scheduledText}</td>
                <td>{row.focusedText}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
