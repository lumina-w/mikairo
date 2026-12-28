import { cloneElement, isValidElement, type ReactElement, type ReactNode, useId } from 'react';
import { Card } from '@/components/atoms/card';
import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot';
import { StatusControl, type StatusControlProps } from '@/components/atoms/status-control';
import { VisuallyHidden } from '@/components/atoms/visually-hidden';
import { cn } from '@/lib/cn';

/** A habit to build, listed first, or a habit to quit, listed after the separator. */
export type WeekTableRowKind = 'build' | 'quit';

/** A day the habit is scheduled: the StatusControl atom, a display or a button. */
export type WeekTableStatusCell = { type: 'status' } & StatusControlProps;

/** A day to come the habit is scheduled: a dashed ring, named by `label`. */
export interface WeekTableScheduledCell {
  /** Read for the day to come, such as "Reading, Friday 13: scheduled". */
  label: string;
  type: 'scheduled';
}

/** A day the habit is not scheduled: an empty cell, named by `label`. */
export interface WeekTableUnscheduledCell {
  /** Read for the empty day, such as "Reading, Saturday 14: not scheduled". */
  label: string;
  type: 'unscheduled';
}

/** Anything the product renders in the cell, such as a relapse mark of a habit to quit. */
export interface WeekTableCustomCell {
  /** The cell content; it carries its own accessible name. */
  content: ReactNode;
  type: 'custom';
}

export type WeekTableCell =
  WeekTableCustomCell | WeekTableScheduledCell | WeekTableStatusCell | WeekTableUnscheduledCell;

export interface WeekTableRow {
  /** Seven cells, one per day column, in the order of the columns. */
  cells: WeekTableCell[];
  /** The category colour of the habit, shown as a dot before its name. */
  color: CategoryColor;
  /** Unique among the rows; the React key of the row. */
  id: string;
  /** Whether the row is a habit to build or a habit to quit. */
  kind: WeekTableRowKind;
  /**
   * The product's router link to the habit, with its `to` and no content, such as
   * `<Link to="/habits/3f2c…" />`; the name renders inside it. Left out, the name is plain text.
   */
  link?: ReactElement;
  /** The days of the week with the minimum met, the first number of the counter. */
  met: number;
  /** The title of the habit, the header of its row. */
  name: string;
  /** The days of the week the habit is scheduled, the second number of the counter. */
  scheduled: number;
}

/** Every text of the WeekTable, passed by the product in its language. */
export interface WeekTableLabels {
  /** Read with each row counter, such as `(5, 7) => "5 of 7 met"`; the visible text is `5/7`. */
  counter: (met: number, scheduled: number) => string;
  /** The header of the footer row with the share of each day, such as "Day". */
  day: string;
  /** The header of the habit column, read and not shown, such as "Habit". */
  habit: string;
  /** Shown in the footer for a day with nothing scheduled, such as "n/a". */
  noneScheduled: string;
  /** The title of the separator above the habits to quit, such as "Habits to quit". */
  quit: string;
  /** The header of the counter column, such as "Total". */
  total: string;
}

/** The names of the marks the legend under the grid explains, passed by the product. */
export interface WeekTableLegend {
  /** The target met, such as "Goal met". */
  goal: string;
  /** Today with something logged under the minimum, such as "In progress". */
  inProgress: string;
  /** The minimum met, such as "Minimum met". */
  minimum: string;
  /** A missed day, such as "Missed". */
  missed: string;
  /** A day pending today, such as "Pending". */
  pending: string;
  /** A day protected by a streak shield, such as "Protected". */
  protected: string;
  /** A scheduled day still to come, such as "Scheduled". */
  scheduled: string;
}

export interface WeekTableProps {
  /** Names the table, read and not shown, such as "Completion by habit and day, week 46". */
  caption: string;
  /** Extra classes for layout, such as width or margin; never to restyle the component. */
  className?: string;
  /**
   * The share of habits met on each day, from 0 to 100, one per column; `null` for a day with
   * nothing scheduled yet, which shows `labels.noneScheduled`.
   */
  dayPercents: (number | null)[];
  /** Every text of the WeekTable, passed by the product in its language. */
  labels: WeekTableLabels;
  /** Names each mark of the cells in a list under the grid; left out, no legend shows. */
  legend?: WeekTableLegend;
  /** The language of the day names and the numbers, such as `es` or `en`; the browser's by default. */
  locale?: string;
  /** The habits, in any order: the table lists the habits to build first, then those to quit. */
  rows: WeekTableRow[];
  /** Today as `YYYY-MM-DD`; its column header is highlighted. Left out, no column is. */
  today?: string;
  /** The share of the week met, from 0 to 100, in the corner of the footer; `null` with none. */
  totalPercent: number | null;
  /** The first day of the week, as the product's `week_start_day`: 0 is Monday, 6 is Sunday. */
  weekStartDay?: number;
  /** Any day of the week shown, as `YYYY-MM-DD`; the columns start on `weekStartDay`. */
  weekOf: string;
}

const DAY_MS = 86_400_000;

function parseUtc(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return Date.UTC(1970, 0, 1);
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function toIso(time: number) {
  return new Date(time).toISOString().slice(0, 10);
}

function capitalize(text: string) {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

const stickyCell = 'sticky left-0 z-1 bg-surface';
// The space around each day column grows with the table's own width, not the window's.
const dayPadding = 'px-0.5 @tablet:px-1.5 @desktop:px-2';
const nameClasses = 'min-w-0 truncate text-xs font-medium text-fg @tablet:text-sm';
const nameLinkClasses = 'rounded-sm no-underline hover:text-fg hover:underline';

const scheduledRing = 'inline-flex shrink-0 rounded-full border border-dashed border-border';

// From the best result to the day still to come.
const legendMarks: { key: keyof WeekTableLegend; status?: StatusControlProps['status'] }[] = [
  { key: 'goal', status: 'goal-met' },
  { key: 'minimum', status: 'min-met' },
  { key: 'inProgress', status: 'in-progress' },
  { key: 'pending', status: 'pending' },
  { key: 'protected', status: 'protected' },
  { key: 'missed', status: 'missed' },
  { key: 'scheduled' },
];

function Legend({ legend }: { legend: WeekTableLegend }) {
  return (
    <ul
      data-part="legend"
      className="m-0 mt-3 flex list-none flex-wrap gap-x-4 gap-y-2 border-t border-border p-0 pt-3"
    >
      {legendMarks.map(({ key, status }) => (
        <li key={key} className="flex items-center gap-2">
          {/* The text beside the mark names it, so the mark itself is not read. */}
          <span aria-hidden="true" className="inline-flex">
            {status ? (
              <StatusControl label={legend[key]} size="sm" status={status} />
            ) : (
              <span data-scheduled="" className={cn(scheduledRing, 'size-6')} />
            )}
          </span>
          <span className="text-xs text-fg-muted">{legend[key]}</span>
        </li>
      ))}
    </ul>
  );
}

function Cell({ cell }: { cell: WeekTableCell | undefined }) {
  if (!cell) return null;
  if (cell.type === 'custom') return <>{cell.content}</>;
  if (cell.type === 'scheduled')
    return (
      <span data-scheduled="" className={cn(scheduledRing, 'size-tap')}>
        <VisuallyHidden>{cell.label}</VisuallyHidden>
      </span>
    );
  if (cell.type === 'unscheduled')
    return (
      <span data-unscheduled="" className="inline-flex size-tap shrink-0">
        <VisuallyHidden>{cell.label}</VisuallyHidden>
      </span>
    );
  return (
    <StatusControl
      celebrate={cell.celebrate}
      label={cell.label}
      onClick={cell.onClick}
      pressed={cell.pressed}
      status={cell.status}
    />
  );
}

/**
 * The week grid of the Week tab of Calendar: a real table whose rows are habits, the habits to build first, then a
 * separator and the habits to quit, and whose seven columns are the days of the week. Each cell is
 * a StatusControl, a dashed ring for a scheduled day to come, an empty cell for an unscheduled day
 * or the product's own content; each row starts with the habit name, a link to the habit when the
 * product passes one, and ends with its met/scheduled counter, and the footer gives the share of
 * each day and of the week.
 * Below 768 px of its own width the table scrolls sideways inside its card, the day names are one
 * letter and the habit names, cut at 96 px, stay in place. From 768 px the whole week fits, the day
 * names are short words and the habit names take up to 240 px; from 1024 px up to 320 px, with more
 * space around each day. The switch follows the table's own column, not the window.
 */
export function WeekTable({
  caption,
  className,
  dayPercents,
  labels,
  legend,
  locale,
  rows,
  today,
  totalPercent,
  weekOf,
  weekStartDay = 0,
}: WeekTableProps) {
  const captionId = useId();
  const anchor = parseUtc(weekOf);
  const lead = (new Date(anchor).getUTCDay() + 6 - weekStartDay + 7) % 7;
  const days = Array.from({ length: 7 }, (_, index) => anchor + (index - lead) * DAY_MS);
  const format = (options: Intl.DateTimeFormatOptions, time: number) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(new Date(time));
  const number = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  const showPercent = (value: number | null) =>
    value === null ? labels.noneScheduled : percent.format(value / 100);
  const build = rows.filter((row) => row.kind === 'build');
  const quit = rows.filter((row) => row.kind === 'quit');

  const renderRow = (row: WeekTableRow) => (
    <tr key={row.id}>
      <th scope="row" className={cn(stickyCell, 'py-1 pr-2 text-left font-normal')}>
        <span className="flex max-w-24 items-center gap-2 @tablet:max-w-60 @desktop:max-w-80">
          <CategoryDot color={row.color} />
          {row.link && isValidElement<{ className?: string }>(row.link) ? (
            cloneElement(row.link, { className: cn(nameClasses, nameLinkClasses) }, row.name)
          ) : (
            <span className={nameClasses}>{row.name}</span>
          )}
        </span>
      </th>
      {days.map((time, index) => (
        <td key={time} className={cn(dayPadding, 'py-1 text-center')}>
          <span className="inline-flex justify-center">
            <Cell cell={row.cells[index]} />
          </span>
        </td>
      ))}
      <td className="py-1 pl-2 text-right">
        <span
          aria-hidden="true"
          className={cn(
            'text-caption font-semibold tabular-nums',
            row.scheduled > 0 && row.met >= row.scheduled ? 'text-success-text' : 'text-fg',
          )}
        >
          {`${number.format(row.met)}/${number.format(row.scheduled)}`}
        </span>
        <VisuallyHidden>{labels.counter(row.met, row.scheduled)}</VisuallyHidden>
      </td>
    </tr>
  );

  return (
    <Card padding="sm" className={cn('w-full min-w-0', className)}>
      <div data-part="frame" className="@container min-w-0">
        <div
          role="region"
          aria-labelledby={captionId}
          // Focusable so a keyboard can scroll the table sideways on a narrow screen.
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          className="relative overflow-x-auto scrollbar-brand rounded-control focus-visible:outline-(length:--mk-border-width-focus) focus-visible:outline-offset-(--mk-offset-focus) focus-visible:outline-action focus-visible:outline-solid"
        >
          <table className="w-full min-w-max border-collapse">
            <caption id={captionId} className="sr-only">
              {caption}
            </caption>
            <thead>
              <tr>
                <th scope="col" className={stickyCell}>
                  <VisuallyHidden>{labels.habit}</VisuallyHidden>
                </th>
                {days.map((time) => {
                  const isToday = today === toIso(time);
                  return (
                    <th
                      key={time}
                      scope="col"
                      aria-current={isToday ? 'date' : undefined}
                      className={cn(dayPadding, 'pb-1 font-normal')}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'flex flex-col items-center gap-0.5 rounded-control py-1',
                          isToday ? 'bg-action-subtle text-action-text' : 'text-fg',
                        )}
                      >
                        <span
                          className={cn(
                            'text-2xs font-semibold',
                            isToday ? 'text-action-text' : 'text-fg-muted',
                          )}
                        >
                          <span className="@tablet:hidden">
                            {capitalize(format({ weekday: 'narrow' }, time))}
                          </span>
                          <span className="hidden @tablet:inline">
                            {capitalize(format({ weekday: 'short' }, time))}
                          </span>
                        </span>
                        <span className="text-sm font-semibold tabular-nums">
                          {format({ day: 'numeric' }, time)}
                        </span>
                      </span>
                      <VisuallyHidden>
                        {format({ weekday: 'long', day: 'numeric', month: 'long' }, time)}
                      </VisuallyHidden>
                    </th>
                  );
                })}
                <th
                  scope="col"
                  className="pb-1 pl-2 text-right text-2xs font-semibold text-fg-muted"
                >
                  {labels.total}
                </th>
              </tr>
            </thead>
            {build.length > 0 && <tbody>{build.map(renderRow)}</tbody>}
            {quit.length > 0 && (
              <tbody>
                <tr>
                  <th
                    scope="rowgroup"
                    colSpan={9}
                    className={cn(
                      'pt-2 pb-1 text-left text-xs font-semibold text-fg-muted',
                      build.length > 0 && 'border-t border-border',
                    )}
                  >
                    <span className="sticky left-0">{labels.quit}</span>
                  </th>
                </tr>
                {quit.map(renderRow)}
              </tbody>
            )}
            <tfoot>
              <tr className="border-t border-border">
                <th
                  scope="row"
                  className={cn(
                    stickyCell,
                    'pt-2 pr-2 text-left text-xs font-semibold text-fg-muted',
                  )}
                >
                  {labels.day}
                </th>
                {days.map((time, index) => {
                  const value = dayPercents[index] ?? null;
                  return (
                    <td
                      key={time}
                      className={cn(
                        dayPadding,
                        'pt-2 text-center text-xs font-semibold tabular-nums',
                        value === null ? 'text-fg-subtle' : 'text-fg',
                      )}
                    >
                      {showPercent(value)}
                    </td>
                  );
                })}
                <td className="pt-2 pl-2 text-right text-caption font-bold text-fg tabular-nums">
                  {showPercent(totalPercent)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
        {legend && <Legend legend={legend} />}
      </div>
    </Card>
  );
}
