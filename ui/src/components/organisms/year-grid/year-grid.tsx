import { ChevronDown, CircleCheck, CircleX, Hourglass, Lock, type LucideIcon } from 'lucide-react';
import { cloneElement, type ReactElement, useId, useState } from 'react';
import { Card } from '@/components/atoms/card/card';
import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { Icon, type IconTone } from '@/components/atoms/icon/icon';
import { Link } from '@/components/atoms/link/link';
import { Text } from '@/components/atoms/text/text';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { cn } from '@/lib/cn';

/** The `state` of a checkpoint, as the API's `CheckpointState` sends it. */
export type YearGridState = 'locked' | 'missed' | 'open' | 'reached';

/** The checkpoint an objective has in a quarter. */
export interface YearGridCell {
  /** Marks a half-year checkpoint, shown in the last quarter of its half. */
  halfYear?: boolean;
  /** The whole cell in words, read in its place: "Emergency fund, first quarter: reached". */
  label: string;
  /** The state of the checkpoint. */
  state: YearGridState;
}

export interface YearGridRow {
  /** One cell per quarter, in order; `null` for a quarter without a checkpoint. */
  cells: readonly (YearGridCell | null)[];
  /** Identifies the objective. */
  id: string;
  /** The router link or the anchor that opens the objective; it takes the title as its text. */
  link: ReactElement<{ children?: string }>;
  /** A line under the title, such as "Also has a half-year checkpoint". */
  note?: string;
  /** The title of the objective, as the person wrote it. */
  title: string;
}

/** A life area with its objectives; the line of the area opens and closes them. */
export interface YearGridArea {
  /** The area colour the product maps, such as `orange`. */
  color: CategoryColor;
  /** Identifies the area. */
  key: string;
  /** The name of the area, such as "Money". */
  label: string;
  /** The objectives of the area; an area without any is left out. */
  rows: readonly YearGridRow[];
  /** What the area holds, so a closed one still says it, such as "3 objectives". */
  summary?: string;
}

export interface YearGridQuarter {
  /** How many checkpoints the quarter has, in words, such as "4 checkpoints". */
  count: string;
  /** The quarter that is running today, highlighted. */
  current?: boolean;
  /** The name of the quarter, such as "First quarter", read in place of `shortLabel`. */
  label: string;
  /** The router link or the anchor that opens the quarter; it takes the names as its content. */
  link: ReactElement<{ children?: string }>;
  /** The name as it shows, such as "Q1". */
  shortLabel: string;
}

/** The words of the grid; each state shows beside its icon and in the legend. */
export interface YearGridLabels {
  /** Read in a cell without a checkpoint, such as "No checkpoint". */
  empty: string;
  /** The half-year mark, such as "Half-year". */
  halfYear: string;
  /** Names the legend of a narrow grid, such as "What each mark means". */
  legend: string;
  /** The header of the objectives, read and not shown, such as "Objective". */
  objective: string;
  /** Each state in one or two words, such as "Reached" or "In progress". */
  states: Record<YearGridState, string>;
}

export interface YearGridProps {
  /** The areas in order, each with its objectives. */
  areas: readonly YearGridArea[];
  /** Names the table; read and not shown, such as "Objectives of 2027 by quarter". */
  caption: string;
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /** The areas that start open when the grid keeps its own state; every one by default. */
  defaultOpenKeys?: readonly string[];
  /** The words of the grid. */
  labels: YearGridLabels;
  /** Runs when the person opens or closes an area; pair it with `openKeys`. */
  onOpenChange?: (key: string, open: boolean) => void;
  /** The open areas, when the product owns the state. */
  openKeys?: readonly string[];
  /** The four quarters of the year, in order. */
  quarters: readonly YearGridQuarter[];
}

/** The same icons and tones as CheckpointTimeline. */
const states: Record<YearGridState, { icon: LucideIcon; tone: IconTone }> = {
  reached: { icon: CircleCheck, tone: 'success' },
  missed: { icon: CircleX, tone: 'warning' },
  open: { icon: Hourglass, tone: 'info' },
  locked: { icon: Lock, tone: 'muted' },
};
const HALF = '½';

// A phone lays the table out as blocks, which takes the table semantics away in some browsers, so
// each part says its role.
const roles = {
  table: { role: 'table' },
  group: { role: 'rowgroup' },
  row: { role: 'row' },
  column: { role: 'columnheader' },
  heading: { role: 'rowheader' },
  cell: { role: 'cell' },
} as const;

function StateMark({ halfYear, labels, state }: YearGridMarkProps) {
  const { icon, tone } = states[state];
  return (
    <span className="inline-flex flex-wrap items-center justify-center gap-1">
      <Icon icon={icon} size="sm" tone={tone} />
      <Text as="span" variant="caption" tone={tone} className="hidden @tablet:inline">
        {labels.states[state]}
      </Text>
      {halfYear && (
        <Text as="span" variant="caption" tone="muted">
          <span className="@tablet:hidden">{HALF}</span>
          <span className="hidden @tablet:inline">{labels.halfYear}</span>
        </Text>
      )}
    </span>
  );
}

interface YearGridMarkProps {
  halfYear?: boolean | undefined;
  labels: YearGridLabels;
  state: YearGridState;
}

/**
 * The year of a vision in one table: a row per objective, grouped by life area, and a column per
 * quarter with the state of its checkpoint. It shows how the year is spread; the title opens the
 * objective and the heading of a quarter opens that quarter, while the cells only inform.
 * Below 768 px of its own width each title sits over its four cells, which keep only their icons,
 * and a legend names them, so nothing scrolls sideways.
 */
export function YearGrid({
  areas,
  caption,
  className,
  defaultOpenKeys,
  labels,
  onOpenChange,
  openKeys,
  quarters,
}: YearGridProps) {
  const id = useId();
  const [ownKeys, setOwnKeys] = useState(() => defaultOpenKeys ?? areas.map((area) => area.key));
  const open = openKeys ?? ownKeys;
  const toggle = (key: string) => {
    const opens = !open.includes(key);
    if (!openKeys) setOwnKeys(opens ? [...open, key] : open.filter((item) => item !== key));
    onOpenChange?.(key, opens);
  };
  const filled = areas.filter((area) => area.rows.length > 0);
  const hasHalfYear = filled.some((area) =>
    area.rows.some((row) => row.cells.some((cell) => cell?.halfYear)),
  );

  return (
    <Card padding="sm" className={cn('w-full min-w-0', className)}>
      <div className="@container flex min-w-0 flex-col gap-3">
        <table {...roles.table} className="block w-full table-fixed border-collapse @tablet:table">
          <caption className="sr-only">{caption}</caption>
          <thead {...roles.group} className="block @tablet:table-header-group">
            <tr {...roles.row} className="grid grid-cols-4 @tablet:table-row">
              <th
                {...roles.column}
                scope="col"
                className="sr-only @tablet:not-sr-only @tablet:w-2/5"
              >
                <VisuallyHidden>{labels.objective}</VisuallyHidden>
              </th>
              {quarters.map((quarter) => (
                <th
                  key={quarter.label}
                  {...roles.column}
                  scope="col"
                  aria-current={quarter.current ? 'date' : undefined}
                  className={cn(
                    'rounded-control px-1 pb-1 text-center font-normal',
                    quarter.current && 'bg-action-subtle',
                  )}
                >
                  <Link asChild variant="standalone">
                    {cloneElement(
                      quarter.link as ReactElement<{ 'aria-label'?: string; children?: string }>,
                      { 'aria-label': `${quarter.shortLabel}, ${quarter.label}` },
                      quarter.shortLabel,
                    )}
                  </Link>
                  <Text
                    as="span"
                    variant="caption"
                    className={cn('block', quarter.current ? 'text-fg' : 'text-fg-muted')}
                  >
                    {quarter.count}
                  </Text>
                </th>
              ))}
            </tr>
          </thead>
          {filled.map((area) => {
            const isOpen = open.includes(area.key);
            const nameId = `${id}-${area.key}`;
            return (
              <tbody
                key={area.key}
                {...roles.group}
                aria-labelledby={nameId}
                data-area={area.key}
                className="block @tablet:table-row-group"
              >
                <tr {...roles.row} className="block border-t border-border @tablet:table-row">
                  <th
                    {...roles.heading}
                    scope="rowgroup"
                    colSpan={quarters.length + 1}
                    className="block p-0 text-start font-normal @tablet:table-cell"
                  >
                    <h3 className="m-0">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => toggle(area.key)}
                        className="flex min-h-tap w-full cursor-pointer items-center gap-2 rounded-control text-start hover:bg-surface-sunken"
                      >
                        <CategoryDot color={area.color} />
                        <Text as="span" variant="label" className="min-w-0 break-words" id={nameId}>
                          {area.label}
                        </Text>
                        {area.summary && (
                          <Text as="span" variant="caption" tone="muted">
                            {area.summary}
                          </Text>
                        )}
                        <Icon
                          icon={ChevronDown}
                          tone="muted"
                          className={cn('ms-auto transition-control', isOpen && 'rotate-180')}
                        />
                      </button>
                    </h3>
                  </th>
                </tr>
                {isOpen &&
                  area.rows.map((row) => (
                    <tr
                      key={row.id}
                      {...roles.row}
                      className="grid grid-cols-4 border-t border-border py-2 @tablet:table-row @tablet:py-0"
                    >
                      <th
                        {...roles.heading}
                        scope="row"
                        className="col-span-4 min-w-0 text-start font-normal break-words @tablet:py-1 @tablet:ps-4 @tablet:pe-2"
                      >
                        <Link asChild variant="standalone" className="max-w-full">
                          {cloneElement(row.link, undefined, row.title)}
                        </Link>
                        {row.note && (
                          <Text as="span" variant="caption" tone="muted" className="block">
                            {row.note}
                          </Text>
                        )}
                      </th>
                      {quarters.map((quarter, index) => {
                        const cell = row.cells[index];
                        return (
                          <td
                            key={quarter.label}
                            {...roles.cell}
                            data-state={cell?.state ?? 'empty'}
                            className="px-1 py-1 text-center align-middle"
                          >
                            {cell && (
                              <span aria-hidden="true">
                                <StateMark
                                  state={cell.state}
                                  halfYear={cell.halfYear}
                                  labels={labels}
                                />
                              </span>
                            )}
                            <VisuallyHidden>{cell?.label ?? labels.empty}</VisuallyHidden>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
              </tbody>
            );
          })}
        </table>
        <ul
          aria-label={labels.legend}
          className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 border-t border-border p-0 pt-3 @tablet:hidden"
        >
          {(Object.keys(states) as YearGridState[]).map((state) => (
            <li key={state} className="inline-flex items-center gap-1">
              <Icon icon={states[state].icon} size="sm" tone={states[state].tone} />
              <Text as="span" variant="caption" tone="muted">
                {labels.states[state]}
              </Text>
            </li>
          ))}
          {hasHalfYear && (
            <li className="inline-flex items-center gap-1">
              <Text as="span" variant="caption" tone="muted">
                <span aria-hidden="true">{HALF}</span> {labels.halfYear}
              </Text>
            </li>
          )}
        </ul>
      </div>
    </Card>
  );
}
