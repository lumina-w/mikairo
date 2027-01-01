import { ChevronDown, Minus } from 'lucide-react';
import {
  cloneElement,
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useId,
  useRef,
  useState,
} from 'react';
import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot';
import { Icon } from '@/components/atoms/icon';
import { StatusControl, type StatusControlProps } from '@/components/atoms/status-control';
import { Text } from '@/components/atoms/text';
import { Tooltip } from '@/components/atoms/tooltip';
import { VisuallyHidden } from '@/components/atoms/visually-hidden';
import { Breadcrumb, type BreadcrumbStep } from '@/components/molecules/breadcrumb';
import { heatmapLevel } from '@/components/organisms/heatmap/heatmap';
import { cn } from '@/lib/cn';
import { heatClasses } from '@/lib/heat';
import { InfoPopover, type InfoPopoverProps } from '@/lib/info-popover';
import { type SectionFilter, SectionHeader } from '@/lib/section-parts';
import { useSoftRows } from '@/lib/soft-changes';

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

/** A day that does not apply to the habit: a grey dash in a soft circle, named by `label`. */
export interface WeekTableUnscheduledCell {
  /** Read for the dash, such as "Reading, Saturday 14: does not apply". */
  label: string;
  type: 'unscheduled';
}

/** A day with nothing logged of a habit that asks for some times, not for days: its word. */
export interface WeekTableFreeCell {
  /** Read for the day, such as "Running, Tuesday 10: free". */
  label: string;
  /** The word shown in the cell, such as "Free". */
  text: string;
  type: 'free';
}

/** A day with no status: to come, not applying or free. */
export type WeekTableMarkProps = (
  | WeekTableFreeCell
  | WeekTableScheduledCell
  | WeekTableUnscheduledCell
) & {
  /** 44 px, as the cells of the table, or 24 px beside a line of text; a free day is always 44 px. */
  size?: 'sm' | 'md';
};

/**
 * From 0 to 100; or, for a cell left blank, why it has no share, such as "Not here yet": it is read
 * and never shown.
 */
export type WeekTableShare = number | string;

/** Which share `shareInfo` explains: the line of the day, of a group or of `overall`. */
export interface WeekTableShareTarget {
  /** The day as `YYYY-MM-DD`; left out for the share of the week, in the total column. */
  date?: string;
  /** The key of the group whose line holds the share. */
  group?: string;
  /** The share is in the line of `overall`. */
  overall?: boolean;
}

/** What a share says under the pointer and where a press on it goes. */
export interface WeekTableShareInfo {
  /** One short sentence for its Tooltip, such as "3 of 4 met" or "Nothing logged yet". */
  hint: string;
  /** Names the button, before the figure, such as "Health, Monday 9". */
  label: string;
  /** Opens the detail of the share, a dialog of the product. */
  onClick: () => void;
}

/** Anything the product renders in the cell, such as a relapse mark of a habit to quit. */
export interface WeekTableCustomCell {
  /** The cell content; it carries its own accessible name. */
  content: ReactNode;
  type: 'custom';
}

export type WeekTableCell = WeekTableCustomCell | WeekTableMarkProps | WeekTableStatusCell;

export interface WeekTableRow {
  /** Seven cells, one per day column, in the order of the columns; `undefined` leaves one empty. */
  cells: (WeekTableCell | undefined)[];
  /** The category colour of the habit, shown as a dot before its name. */
  color: CategoryColor;
  /** A few words under the name, such as the subcategory of the habit. */
  detail?: string;
  /** Unique among the rows; the React key of the row. */
  id: string;
  /** Whether the row of `rows` is a habit to build (the default) or to quit; `groups` ignore it. */
  kind?: WeekTableRowKind;
  /**
   * The product's router link to the habit, with its `to` and no content, such as
   * `<Link to="/habits/3f2c…" />`; the name renders inside it. Left out, the name is plain text.
   */
  link?: ReactElement;
  /** The days, or the times, with the minimum met, the first number of the counter. */
  met: number;
  /** The title of the habit, the header of its row. */
  name: string;
  /** Runs when the person presses the name, a button then, such as to open the detail in place. */
  onSelect?: () => void;
  /** The days the habit is scheduled, or the times it asks for: the second number of the counter. */
  scheduled: number;
}

/** The rows that go together inside a group, such as the habits of a category. */
export interface WeekTableSubgroup {
  /**
   * Its name, a link when it has an address; the only one of an open group goes on the group's line.
   * Without it the rows follow the group's name.
   */
  heading?: BreadcrumbStep;
  /** A key unique within its group. */
  key: string;
  /** Its name as plain text, when it has no address; `heading` takes its place. */
  label?: string;
  /** The habits, in order. */
  rows: readonly WeekTableRow[];
}

/** A group of rows that opens and closes, such as a life area, with its own shares in sight. */
export interface WeekTableGroup {
  /**
   * The share of its habits met on each day, as in `dayPercents` of the table; with `days`,
   * `undefined` for a day that is not in it.
   */
  dayPercents: (WeekTableShare | undefined)[];
  /**
   * For a group that is a week of its own, such as the weeks of a month: its seven days as
   * `YYYY-MM-DD`, one per column, `undefined` for one left empty, such as a day of another month. Its
   * line then shows each day number over its share, one button to the day with `onSelectDay`, and the
   * header of the table only names the weekdays.
   */
  days?: readonly (string | undefined)[];
  /** A key unique within the table. */
  key: string;
  /** The name of the group; without it the rows always show, with nothing to collapse. */
  label?: string;
  /** A router link the name renders in, with its `to` and no content. */
  link?: ReactElement;
  /** What it holds, under the name, such as "5 habits". */
  progress?: string;
  /** Its rows, in one or more smaller groups. */
  subgroups: readonly WeekTableSubgroup[];
  /** The share of the week its habits met, from 0 to 100, or why it is blank. */
  totalPercent: WeekTableShare;
}

/** A second line of shares, under the first, for more habits than the ones in the table. */
export interface WeekTableOverall {
  /** The share met on each day, as in `dayPercents` of the table. */
  dayPercents: WeekTableShare[];
  /** What the line covers, such as "All habits". */
  label: string;
  /** The share of the week met, from 0 to 100, or why it is blank. */
  totalPercent: WeekTableShare;
}

/** Every text of the WeekTable, passed by the product in its language. */
export interface WeekTableLabels {
  /** Read with each row counter, such as `(5, 7) => "5 of 7 met"`; the visible text is `5/7`. */
  counter: (met: number, scheduled: number) => string;
  /**
   * The header of the first row, with the share of each day: what it covers, such as "Day total", or
   * "Month total" when the groups are weeks.
   */
  day: string;
  /** The header of the habit column, read and not shown, such as "Habit". */
  habit: string;
  /** The title of the separator above the habits to quit of `rows`, such as "Habits to quit". */
  quit?: string;
  /** The header of the counter column, such as "Total". */
  total: string;
}

/** The names of the marks the legend under the grid explains, passed by the product. */
export interface WeekTableLegend {
  /** A day with nothing logged that a habit with some times leaves free; left out, no key shows. */
  free?: string;
  /** The short word the cells show for a free day, the mark of `free`, such as "Free". */
  freeMark?: string;
  /** The target met, such as "Goal met". */
  goal: string;
  /** Today with something logged under the minimum, such as "In progress". */
  inProgress: string;
  /** The minimum met, such as "Minimum met". */
  minimum: string;
  /** A missed day of a habit to build, such as "Missed". */
  missed: string;
  /** A day over the limit of a habit to quit, such as "Over the limit"; left out with none. */
  overLimit?: string;
  /** A day pending today, such as "Pending". */
  pending: string;
  /** A day protected by a streak shield, such as "Protected". */
  protected: string;
  /** A scheduled day still to come, such as "Scheduled". */
  scheduled: string;
  /** A day that does not apply to the habit, such as "Does not apply". */
  unscheduled: string;
}

export interface WeekTableProps {
  /** With `title`: the controls of the table beside it, such as Filter. */
  action?: ReactNode;
  /** Names the table, read and not shown, such as "Completion by habit and day, week 46". */
  caption: string;
  /** Extra classes for layout, such as width or margin; never to restyle the component. */
  className?: string;
  /** With `groups`: the text of the button that closes every group, such as "Collapse all". */
  collapseAllLabel?: string;
  /**
   * The share of habits met on each day, one per column: from 0 to 100, or the reason a day shows
   * none, read in its blank cell. Empty when the groups are weeks, as a column is then no single day.
   */
  dayPercents: WeekTableShare[];
  /** What shows in place of the table when it has no habit, such as after filtering. */
  empty?: ReactNode;
  /** With `groups`: the text of the button that opens every group, such as "Expand all". */
  expandAllLabel?: string;
  /** With `title`: the filters that narrow the habits now, as removable chips under it. */
  filters?: readonly SectionFilter[];
  /** Names the list of filters, such as "Active filters"; needed with `filters`. */
  filtersLabel?: string;
  /** The habits in groups that open and close, in order; they take the place of `rows`. */
  groups?: readonly WeekTableGroup[];
  /** One short line under the `title` that says what the table shows. */
  description?: string;
  /** The accessible name of the button of a day, such as "See Monday, 9 November"; with `onSelectDay`. */
  dayLabel?: (date: string) => string;
  /** Explains the shares: an info button in the top start corner of the card opens it in a Popover. */
  info?: InfoPopoverProps;
  /** Every text of the WeekTable, passed by the product in its language. */
  labels: WeekTableLabels;
  /** Names each mark of the cells in a list under the grid; left out, no legend shows. */
  legend?: WeekTableLegend;
  /** The language of the day names and the numbers, such as `es` or `en`; the browser's by default. */
  locale?: string;
  /** A line under the table, above the legend, such as how many habits it leaves out. */
  note?: ReactNode;
  /** Runs with the keys of the groups to open or close; pair it with `openKeys`. */
  onOpenChange?: (keys: readonly string[], open: boolean) => void;
  /** Runs with a day as `YYYY-MM-DD` when the person presses its header, a button then. */
  onSelectDay?: (date: string) => void;
  /** The keys of the open groups, when the product owns the state; left out, all start open. */
  openKeys?: readonly string[];
  /** A second line of shares under the first, for more habits than the ones shown, such as all of them. */
  overall?: WeekTableOverall;
  /** The habits, in any order: the table lists the habits to build first, then those to quit. */
  rows?: WeekTableRow[];
  /**
   * The detail of a share: when it returns something, the share is a button named by its `label`
   * and the figure, with its `hint` in a Tooltip, and a press runs its `onClick`. For a day of a group
   * with `days` only the `hint` is used: its button opens the day.
   */
  shareInfo?: (share: WeekTableShareTarget) => WeekTableShareInfo | undefined;
  /** What the table holds, such as "Habits to build"; an `h2` over the card. */
  title?: string;
  /** Today as `YYYY-MM-DD`; its column header is highlighted. Left out, no column is. */
  today?: string;
  /** The share of the week met, from 0 to 100, at the end of the first row, or why it is blank. */
  totalPercent: WeekTableShare;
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
const nameClasses = 'min-w-0 text-xs font-medium text-fg @tablet:text-sm';
const nameLinkClasses = 'rounded-sm no-underline hover:text-fg hover:underline';

const scheduledRing =
  'inline-flex shrink-0 rounded-full border-(length:--mk-border-width-strong) border-dashed border-fg-subtle';

// The marks with no status of their own: the dash of a day that does not apply and the word of a free one.
const softCircle =
  'inline-flex shrink-0 items-center justify-center rounded-full bg-track text-fg-muted';

// The tree of an open group, as GroupedSection draws it: one line that every first cell continues,
// so it stays whole through headings and rows. A phone gives it 14 px, so the names keep their room.
const treeLine =
  "before:absolute before:inset-y-0 before:start-1 before:border-s before:border-border-control before:content-[''] @tablet:before:start-3.5";
const treeIndent = 'ps-3.5 @tablet:ps-7.5';
const treeBranch =
  "relative before:absolute before:-start-2.5 before:top-1/2 before:w-2 before:border-t before:border-border-control before:content-[''] @tablet:before:-start-4 @tablet:before:w-3";
// Beside the line a name takes two lines on a phone, so it reads as much as without it.
const treeNameFit = 'line-clamp-2 break-words @tablet:line-clamp-1';

/** The mark a legend draws; none for a scheduled day still to come. */
type LegendStatus = StatusControlProps['status'] | 'free' | 'unscheduled' | undefined;

// From the best result to the day still to come.
const legendMarks: {
  key: Exclude<keyof WeekTableLegend, 'freeMark'>;
  status?: LegendStatus;
}[] = [
  { key: 'goal', status: 'goal-met' },
  { key: 'minimum', status: 'min-met' },
  { key: 'inProgress', status: 'in-progress' },
  { key: 'pending', status: 'pending' },
  { key: 'protected', status: 'protected' },
  { key: 'missed', status: 'missed' },
  { key: 'overLimit', status: 'over-limit' },
  { key: 'scheduled' },
  { key: 'free', status: 'free' },
  { key: 'unscheduled', status: 'unscheduled' },
];

/** The small mark of the legend; the words beside it name it. */
function SmallMark({ label, status }: { label: string; status: LegendStatus }) {
  if (status === 'free')
    return (
      <span data-free="" className={cn(softCircle, 'size-tap text-2xs')}>
        {label}
      </span>
    );
  if (!status) return <span data-scheduled="" className={cn(scheduledRing, 'size-6')} />;
  if (status === 'unscheduled')
    return (
      <span data-unscheduled="" className={cn(softCircle, 'size-6')}>
        <Icon icon={Minus} size="sm" tone="muted" />
      </span>
    );
  return <StatusControl label={label} size="sm" status={status} />;
}

function Legend({ legend }: { legend: WeekTableLegend }) {
  return (
    <ul
      data-part="legend"
      className="m-0 mt-3 flex list-none flex-wrap gap-x-4 gap-y-2 border-t border-border p-0 pt-3"
    >
      {legendMarks.map(({ key, status }) => {
        const name = legend[key];
        if (!name) return null;
        return (
          <li key={key} className="flex items-center gap-2">
            {/* The text beside the mark names it, so the mark itself is not read. */}
            <span aria-hidden="true" className="inline-flex">
              <SmallMark label={(key === 'free' && legend.freeMark) || name} status={status} />
            </span>
            <span className="text-xs text-fg-muted">{name}</span>
          </li>
        );
      })}
    </ul>
  );
}

export interface WeekTableFigureProps {
  /** The language of the number, such as `es` or `en`; the browser's by default. */
  locale?: string;
  /** The share it shows, from 0 to 100. */
  value: number;
}

/** A share on the fill of its level, as the cells of the table show it, for the words that explain it. */
export function WeekTableFigure({ locale, value }: WeekTableFigureProps) {
  const level = heatmapLevel(value / 100);
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  return (
    <span
      data-level={level}
      className={cn(
        'inline-flex h-8 w-14 shrink-0 items-center justify-center rounded-control text-xs font-semibold tabular-nums forced-colors:border forced-colors:border-[CanvasText]',
        heatClasses[level],
      )}
    >
      {percent.format(value / 100)}
    </span>
  );
}

/**
 * The mark of a day with no status, as the cells show it, so what explains the table can use the
 * same one: a dashed ring to come, a grey dash in a soft circle for a day that does not apply, or its
 * word in the same circle when free.
 */
export function WeekTableMark({ size = 'md', ...props }: WeekTableMarkProps) {
  const box = size === 'sm' ? 'size-6' : 'size-tap';
  const name = <VisuallyHidden>{props.label}</VisuallyHidden>;
  if (props.type === 'scheduled')
    return (
      <span data-scheduled="" className={cn(scheduledRing, box)}>
        {name}
      </span>
    );
  if (props.type === 'unscheduled')
    return (
      <span data-unscheduled="" className={cn(softCircle, box)}>
        <Icon icon={Minus} size="sm" tone="muted" />
        {name}
      </span>
    );
  return (
    <span
      data-free=""
      // The word does not fit in 24 px, so this mark keeps its 44 px circle in every size.
      className={cn(softCircle, 'size-tap text-2xs')}
    >
      <span aria-hidden="true">{props.text}</span>
      {name}
    </span>
  );
}

function Cell({ cell }: { cell: WeekTableCell | undefined }) {
  if (!cell) return null;
  if (cell.type === 'custom') return <>{cell.content}</>;
  if (cell.type !== 'status') return <WeekTableMark {...cell} />;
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
 * a StatusControl, a dashed ring for a scheduled day to come, a dash for a day that does not apply,
 * a word for a free day or the product's own content; each row starts with the habit name, a link to the habit when the
 * product passes one, and ends with its met/scheduled counter. The first row gives the share of
 * each day and of the week; every share, the totals included, paints its level, from `heatmap-0` to
 * `heatmap-4`, a cell with none is blank, and the counters of the habits have no fill.
 * With `shareInfo` a share is a button with a Tooltip that opens its detail.
 * With `groups` the habits come in groups that unfold and fold, such as the life areas: the line of a
 * group shows its own shares, so a closed group still says how its week goes, and what an open one
 * holds hangs from a tree line, as in GroupedSection. A group with `days` is a week of its own, such
 * as the weeks of a month, and its line also has its day numbers. With `title` the table
 * is a section with its name, its controls and its filters over the card.
 * Below 768 px of its own width the table scrolls sideways inside its card, the day names are one
 * letter and the habit names, cut at 96 px, stay in place. From 768 px the whole week fits, the day
 * names are short words and the habit names take up to 240 px; from 1024 px up to 320 px, with more
 * space around each day. The switch follows the table's own column, not the window.
 */
export function WeekTable({
  action,
  caption,
  className,
  collapseAllLabel,
  dayLabel,
  description,
  dayPercents,
  empty,
  expandAllLabel,
  filters,
  filtersLabel,
  groups,
  info,
  labels,
  legend,
  locale,
  note,
  onOpenChange,
  onSelectDay,
  openKeys,
  overall,
  rows = [],
  shareInfo,
  title,
  today,
  totalPercent,
  weekOf,
  weekStartDay = 0,
}: WeekTableProps) {
  const byWeek = (groups ?? []).some((group) => group.days);
  const captionId = useId();
  const titleId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const regionRef = useRef<HTMLDivElement>(null);
  const [closed, setClosed] = useState<readonly string[]>([]);
  const isOpen = (key: string) => (openKeys ? openKeys.includes(key) : !closed.includes(key));
  const change = (keys: readonly string[], open: boolean) => {
    if (!openKeys)
      setClosed((before) => [
        ...before.filter((key) => !keys.includes(key)),
        ...(open ? [] : keys),
      ]);
    onOpenChange?.(keys, open);
  };
  // A week stays with no habit in it, as its days still open.
  const filled = (groups ?? []).filter(
    (group) => group.days ?? group.subgroups.some((sub) => sub.rows.length),
  );
  const collapsible = filled.filter((group) => group.label).map((group) => group.key);
  const anyOpen = collapsible.some(isOpen);
  const folding = useSoftRows(
    regionRef,
    filled.map(({ key, label }) => ({ key, open: !label || isOpen(key) })),
  );
  const anchor = parseUtc(weekOf);
  const lead = (new Date(anchor).getUTCDay() + 6 - weekStartDay + 7) % 7;
  const days = Array.from({ length: 7 }, (_, index) => anchor + (index - lead) * DAY_MS);
  const format = (options: Intl.DateTimeFormatOptions, time: number) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(new Date(time));
  const number = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  const build = groups ? [] : rows.filter((row) => row.kind !== 'quit');
  const quit = groups ? [] : rows.filter((row) => row.kind === 'quit');

  // The groups keep the columns still as they open and close; plain rows take the width they need.
  const nameWidth = groups
    ? 'w-24 @tablet:w-60 @desktop:w-80'
    : 'max-w-24 @tablet:max-w-60 @desktop:max-w-80';

  // Each cell keeps its content in a `data-fold` box, whose height plays when a group opens or closes.
  const renderRow = (row: WeekTableRow, inTree = false, leaving = false) => (
    <tr key={row.id} inert={leaving}>
      <th
        scope="row"
        data-tree={inTree ? '' : undefined}
        className={cn(stickyCell, 'pr-2 text-left font-normal', inTree && treeLine)}
      >
        <span
          data-fold=""
          className={cn('flex items-center gap-2 py-1', nameWidth, inTree && treeIndent)}
        >
          <CategoryDot color={row.color} />
          <span className="flex min-w-0 flex-col">
            {row.link && isValidElement<{ className?: string }>(row.link) ? (
              cloneElement(
                row.link,
                { className: cn(nameClasses, nameLinkClasses, inTree ? treeNameFit : 'truncate') },
                row.name,
              )
            ) : row.onSelect ? (
              <button
                type="button"
                onClick={row.onSelect}
                // The target reaches 44 px without making the row taller.
                className={cn(nameClasses, nameLinkClasses, 'relative cursor-pointer text-start')}
              >
                <span
                  className={cn(
                    "before:absolute before:-inset-y-3 before:inset-x-0 before:content-['']",
                    inTree ? treeNameFit : 'block truncate',
                  )}
                >
                  {row.name}
                </span>
              </button>
            ) : (
              <span className={cn(nameClasses, inTree ? treeNameFit : 'truncate')}>{row.name}</span>
            )}
            {row.detail && (
              <span className="truncate text-2xs text-fg-muted">
                <VisuallyHidden>, </VisuallyHidden>
                {row.detail}
              </span>
            )}
          </span>
        </span>
      </th>
      {days.map((time, index) => (
        <td key={time} className={dayPadding}>
          <span data-fold="" className="flex justify-center py-1">
            <Cell cell={row.cells[index]} />
          </span>
        </td>
      ))}
      <td className="pl-2 text-right">
        <span data-fold="" className="relative block py-1">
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
        </span>
      </td>
    </tr>
  );

  // The heat map of the week: every share paints the level of its percentage, 0 % included.
  const renderShare = (value: WeekTableShare | undefined, target: WeekTableShareTarget) => {
    if (value === undefined) return null;
    // A blank cell still says why to a screen reader.
    if (typeof value === 'string') return <VisuallyHidden>{value}</VisuallyHidden>;
    const figure = percent.format(value / 100);
    const level = heatmapLevel(value / 100);
    const inDay = target.date !== undefined;
    const detail = shareInfo?.(target);
    const box = cn(
      'h-8 min-w-tap items-center justify-center rounded-control forced-colors:border forced-colors:border-[CanvasText]',
      inDay ? 'mx-auto flex w-full px-1' : 'inline-flex px-1.5',
      heatClasses[level],
    );
    if (!detail)
      return (
        <span data-level={level} className={box}>
          {figure}
        </span>
      );
    return (
      <Tooltip content={detail.hint} className={inDay ? 'flex w-full' : undefined}>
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
  };
  // A day of a group that is a week: its number over its share, both in one button to the day.
  const renderWeekDay = (date: string, value: WeekTableShare | undefined, group: string) => {
    const time = parseUtc(date);
    const isToday = today === date;
    const share = typeof value === 'number' ? percent.format(value / 100) : undefined;
    const level = typeof value === 'number' ? heatmapLevel(value / 100) : undefined;
    const name = [
      dayLabel?.(date) ?? format({ weekday: 'long', day: 'numeric', month: 'long' }, time),
      share ?? value,
    ]
      .filter(Boolean)
      .join(', ');
    const classes = 'mx-auto flex w-full min-w-tap flex-col items-center gap-0.5 rounded-control';
    const content = (
      <>
        <span
          aria-hidden="true"
          className={cn(
            'rounded-control px-1.5 text-sm font-semibold',
            isToday ? 'bg-action-subtle text-action-text' : 'text-fg',
          )}
        >
          {format({ day: 'numeric' }, time)}
        </span>
        {/* A blank share keeps its room, so the numbers of a week stay in one line. */}
        <span
          aria-hidden="true"
          data-level={level}
          className={cn(
            'flex h-8 w-full items-center justify-center rounded-control px-1',
            level !== undefined && 'forced-colors:border forced-colors:border-[CanvasText]',
            level !== undefined && heatClasses[level],
          )}
        >
          {share}
        </span>
      </>
    );
    const current = isToday ? ('date' as const) : undefined;
    if (!onSelectDay)
      return (
        <span aria-current={current} className={classes}>
          {content}
          <VisuallyHidden>{name}</VisuallyHidden>
        </span>
      );
    const button = (
      <button
        type="button"
        aria-current={current}
        aria-haspopup="dialog"
        aria-label={name}
        onClick={() => onSelectDay(date)}
        className={cn(classes, 'cursor-pointer hover:underline')}
      >
        {content}
      </button>
    );
    const hint = share === undefined ? undefined : shareInfo?.({ date, group })?.hint;
    return hint ? (
      <Tooltip content={hint} className="flex w-full">
        {button}
      </Tooltip>
    ) : (
      button
    );
  };
  const weekDayCells = (
    { key, dayPercents: values }: WeekTableGroup,
    dates: readonly (string | undefined)[],
  ) =>
    days.map((time, index) => {
      const date = dates[index];
      return (
        <td
          key={time}
          className={cn(
            dayPadding,
            'py-1 text-center align-bottom text-xs font-medium tabular-nums',
          )}
        >
          {date && renderWeekDay(date, values[index], key)}
        </td>
      );
    });
  const shareCells = (
    values: readonly (WeekTableShare | undefined)[],
    target: Omit<WeekTableShareTarget, 'date'> = {},
    classes = 'font-medium',
  ) =>
    days.map((time, index) => (
      <td
        key={time}
        className={cn(dayPadding, 'h-10 py-1 text-center text-xs tabular-nums', classes)}
      >
        {renderShare(values[index], { ...target, date: toIso(time) })}
      </td>
    ));

  const renderGroup = (group: WeekTableGroup) => {
    const { key, label, link, progress } = group;
    const subgroups = group.subgroups.filter((sub) => sub.rows.length > 0);
    const only = link && subgroups.length === 1 ? subgroups[0]?.heading : undefined;
    const open = !label || isOpen(key);
    const leaving = !open && folding.includes(key);
    const chevron = (
      <Icon
        icon={ChevronDown}
        size="md"
        tone="muted"
        className={cn('transition-control', open && 'rotate-180')}
      />
    );
    // Its target is the whole cell; the links of the name lie over it.
    const toggle = {
      type: 'button',
      'aria-expanded': open,
      onClick: () => change([key], !open),
    } as const;
    return (
      <tbody key={key} data-group={key}>
        {label && (
          <tr className="border-t border-border">
            <th scope="rowgroup" className={cn(stickyCell, 'py-1 pr-2 text-left font-normal')}>
              <span className={cn('flex min-h-tap items-center gap-1', nameWidth)}>
                <span className="flex min-w-0 grow flex-col">
                  {link ? (
                    <Breadcrumb
                      className="relative z-1 w-fit"
                      headingLevel={3}
                      items={[{ label, link }, ...(open && only ? [only] : [])]}
                    />
                  ) : (
                    <h3 className="m-0 flex min-w-0">
                      <button
                        {...toggle}
                        className="min-w-0 cursor-pointer rounded-sm text-start text-xs font-semibold break-words text-fg after:absolute after:inset-0 after:content-[''] @tablet:text-sm"
                      >
                        {label}
                      </button>
                    </h3>
                  )}
                  {progress && (
                    <span className="text-2xs text-fg-muted tabular-nums">
                      <VisuallyHidden>, </VisuallyHidden>
                      {progress}
                    </span>
                  )}
                </span>
                {link ? (
                  <button
                    {...toggle}
                    aria-label={label}
                    className="flex flex-none cursor-pointer rounded-sm after:absolute after:inset-0 after:content-['']"
                  >
                    {chevron}
                  </button>
                ) : (
                  chevron
                )}
              </span>
            </th>
            {group.days
              ? weekDayCells(group, group.days)
              : shareCells(group.dayPercents, { group: key })}
            <td
              className={cn(
                'py-1 pl-2 text-right text-caption font-semibold text-fg tabular-nums',
                group.days && 'align-bottom',
              )}
            >
              {renderShare(group.totalPercent, { group: key })}
            </td>
          </tr>
        )}
        {(open || leaving) &&
          subgroups.map((sub) => (
            <Fragment key={sub.key}>
              {(sub.heading ?? sub.label) && !only && (
                <tr inert={leaving}>
                  <th scope="rowgroup" colSpan={9} className="text-left font-normal">
                    {/* The space is inside, so the line runs the whole height of the row. */}
                    <div
                      data-fold=""
                      data-tree={label ? '' : undefined}
                      className={cn(
                        'sticky left-0 w-fit pt-2 pb-1',
                        label && treeLine,
                        label && treeIndent,
                      )}
                    >
                      <div className={label && treeBranch}>
                        {sub.heading ? (
                          <Breadcrumb headingLevel={label ? 4 : 3} items={[sub.heading]} />
                        ) : (
                          <Text as={label ? 'h4' : 'h3'} variant="bodySm">
                            {sub.label}
                          </Text>
                        )}
                      </div>
                    </div>
                  </th>
                </tr>
              )}
              {sub.rows.map((row) => renderRow(row, Boolean(label), leaving))}
            </Fragment>
          ))}
      </tbody>
    );
  };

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
                  if (byWeek)
                    return (
                      <th
                        key={time}
                        scope="col"
                        className={cn(dayPadding, 'pb-1 text-2xs font-semibold text-fg-muted')}
                      >
                        <span aria-hidden="true" className="@tablet:hidden">
                          {capitalize(format({ weekday: 'narrow' }, time))}
                        </span>
                        <span aria-hidden="true" className="hidden @tablet:inline">
                          {capitalize(format({ weekday: 'short' }, time))}
                        </span>
                        <VisuallyHidden>{format({ weekday: 'long' }, time)}</VisuallyHidden>
                      </th>
                    );
                  const isToday = today === toIso(time);
                  const fullDay = format({ weekday: 'long', day: 'numeric', month: 'long' }, time);
                  return (
                    <th
                      key={time}
                      scope="col"
                      aria-current={isToday ? 'date' : undefined}
                      className={cn(dayPadding, 'pb-1 font-normal', onSelectDay && 'relative')}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'flex min-w-tap flex-col items-center gap-0.5 rounded-control py-1',
                          isToday ? 'bg-action-subtle text-action-text' : 'text-fg',
                          onSelectDay && !isToday && 'hover:bg-surface-sunken',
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
                      {onSelectDay ? (
                        <button
                          type="button"
                          aria-label={dayLabel?.(toIso(time)) ?? fullDay}
                          onClick={() => onSelectDay(toIso(time))}
                          className="absolute inset-0 cursor-pointer rounded-control"
                        />
                      ) : (
                        <VisuallyHidden>{fullDay}</VisuallyHidden>
                      )}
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
            <tbody data-part="shares">
              <tr>
                <th
                  scope="row"
                  className={cn(
                    stickyCell,
                    'py-1 pr-2 text-left text-xs font-semibold text-fg-muted',
                  )}
                >
                  <span className={cn('block', groups && nameWidth)}>{labels.day}</span>
                </th>
                {shareCells(dayPercents, {}, 'font-semibold')}
                <td className="py-1 pl-2 text-right text-caption font-bold text-fg tabular-nums">
                  {renderShare(totalPercent, {})}
                </td>
              </tr>
              {overall && (
                <tr data-part="overall">
                  <th
                    scope="row"
                    className={cn(
                      stickyCell,
                      'py-1 pr-2 text-left text-xs font-normal text-fg-muted',
                    )}
                  >
                    <span className={cn('block', nameWidth)}>{overall.label}</span>
                  </th>
                  {shareCells(overall.dayPercents, { overall: true })}
                  <td className="py-1 pl-2 text-right text-caption text-fg-muted tabular-nums">
                    {renderShare(overall.totalPercent, { overall: true })}
                  </td>
                </tr>
              )}
            </tbody>
            {filled.map(renderGroup)}
            {build.length > 0 && <tbody>{build.map((row) => renderRow(row))}</tbody>}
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
                {quit.map((row) => renderRow(row))}
              </tbody>
            )}
          </table>
        </div>
        {note && (
          <div data-part="note" className="mt-3 text-xs text-fg-muted">
            {note}
          </div>
        )}
        {legend && <Legend legend={legend} />}
      </div>
    </Card>
  );
  const body = empty && filled.length + build.length + quit.length === 0 ? empty : card;
  if (!title) return body;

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
        {(collapsible.length > 1 || action) && (
          <>
            {collapsible.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-describedby={titleId}
                onClick={() =>
                  change(
                    collapsible.filter((key) => isOpen(key) === anyOpen),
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
      {body}
    </section>
  );
}
