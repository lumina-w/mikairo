import { ChevronDown, CircleCheck, CircleX, Hourglass, Lock, type LucideIcon } from 'lucide-react';
import { type ReactNode, useId, useRef, useState } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { StatusPill, type StatusPillTone } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';
import { useSoftFold } from '@/lib/soft-changes';

/** The `state` of a checkpoint, as the API's `CheckpointState` sends it. */
export type CheckpointTimelineState = 'locked' | 'missed' | 'open' | 'reached';

/** The length of the period of a checkpoint, which decides how it is drawn. */
export type CheckpointTimelineLevel = 'half_year' | 'month' | 'quarter';

export interface CheckpointTimelineItem {
  /** What can be done with the checkpoint, such as a Button that plans it. */
  actions?: ReactNode;
  /** What hangs from the checkpoint, such as its goal and its habits in ListRows. */
  children?: ReactNode;
  /** What is expected at its end, such as "$600,000 saved". */
  expected: string;
  /** Identifies the checkpoint in the list. */
  id: string;
  /**
   * The checkpoints inside it, in order: the quarters of a half-year or the months of a quarter.
   * They show before its `children`.
   */
  items?: readonly CheckpointTimelineItem[];
  /**
   * `half_year` is a heading over its quarters, without a marker; `quarter` has the marker of the
   * year and is the one that opens and closes; `month` is one line. `quarter` by default.
   */
  level?: CheckpointTimelineLevel;
  /**
   * Why it cannot be planned yet, such as "You can plan it from 29 March": it always shows under
   * what is expected, and the texts of the checkpoint go muted. What its menu cannot do yet takes
   * the same words in its `disabledReason`.
   */
  lockedReason?: string;
  /** Its actions in one Menu, at the end of its first line, after the state. */
  menu?: ReactNode;
  /** Indents a quarter under the half-year before it, in a list without `items`. */
  nested?: boolean;
  /** A line under what is expected, such as "Opens on 28 June" or "Ended with $540,000". */
  note?: string;
  /** The period in words, such as "Third quarter". */
  period: string;
  /** The state of the checkpoint. */
  state: CheckpointTimelineState;
  /** The state in words, such as "Locked", "Open", "Reached" or "Missed". */
  stateLabel: string;
}

export interface CheckpointTimelineProps {
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /**
   * The ids of the quarters that start open, such as the current one, when the timeline owns the
   * state. With it or `openIds` the quarters open and close; without both, all of it always shows.
   */
  defaultOpenIds?: readonly string[];
  /** The level of the heading of each half-year; `3` by default. */
  headingLevel?: 3 | 4;
  /** The checkpoints in the order of the year, a half-year before its quarters. */
  items: readonly CheckpointTimelineItem[];
  /** Names the list, such as "Checkpoints of the year". */
  label: string;
  /** Runs with the id of the quarter the person opens or closes. */
  onOpenChange?: (id: string, open: boolean) => void;
  /** The ids of the open quarters, when the product owns the state; pair it with `onOpenChange`. */
  openIds?: readonly string[];
}

const states: Record<
  CheckpointTimelineState,
  { icon: LucideIcon; marker: string; tone: StatusPillTone }
> = {
  locked: { icon: Lock, marker: 'border-border-control bg-surface', tone: 'neutral' },
  missed: { icon: CircleX, marker: 'border-warning bg-warning', tone: 'warning' },
  open: { icon: Hourglass, marker: 'border-action bg-action', tone: 'info' },
  reached: { icon: CircleCheck, marker: 'border-success bg-success', tone: 'success' },
};

interface Folding {
  isOpen: (id: string) => boolean;
  toggle: (id: string) => void;
}

interface ItemProps {
  folding: Folding | undefined;
  headingLevel: 3 | 4;
  item: CheckpointTimelineItem;
  last: boolean;
}

/** The state in words and the menu, at the end of the first line. */
function Status({ item }: { item: CheckpointTimelineItem }) {
  const { icon, tone } = states[item.state];
  return (
    <span className="flex flex-none items-center gap-1">
      <StatusPill icon={icon} tone={tone}>
        {item.stateLabel}
      </StatusPill>
      {item.menu}
    </span>
  );
}

/** What is expected at the end, with its note and why it waits. */
function Expected({ item }: { item: CheckpointTimelineItem }) {
  return (
    <>
      <Text
        as="span"
        variant="bodySm"
        tone={item.lockedReason ? 'muted' : undefined}
        className="break-words tabular-nums"
      >
        {item.expected}
      </Text>
      {[item.note, item.lockedReason].filter(Boolean).map((line) => (
        <Text key={line} as="span" variant="caption" tone="muted" className="tabular-nums">
          {line}
        </Text>
      ))}
    </>
  );
}

function Checkpoints({
  items,
  label,
  ...shared
}: Omit<ItemProps, 'item' | 'last'> & {
  items: readonly CheckpointTimelineItem[];
  label: string;
}) {
  return (
    <ol aria-label={label} className="m-0 flex list-none flex-col p-0">
      {items.map((item, index) => {
        const props = { ...shared, item, last: index === items.length - 1 };
        if (item.level === 'half_year') return <HalfYear key={item.id} {...props} />;
        if (item.level === 'month') return <Month key={item.id} {...props} />;
        return <Quarter key={item.id} {...props} />;
      })}
    </ol>
  );
}

function HalfYear({ folding, headingLevel, item, last }: ItemProps) {
  return (
    <li
      data-level="half_year"
      data-state={item.state}
      className={cn('flex flex-col gap-3', !last && 'pb-6')}
    >
      <div className="flex items-start justify-between gap-stack">
        <div className="flex min-w-0 flex-col gap-0.5">
          <Text
            as={`h${headingLevel}`}
            variant="title"
            tone={item.lockedReason ? 'muted' : undefined}
          >
            {item.period}
          </Text>
          <Expected item={item} />
        </div>
        <Status item={item} />
      </div>
      {item.items && item.items.length > 0 && (
        <Checkpoints
          items={item.items}
          label={item.period}
          folding={folding}
          headingLevel={headingLevel}
        />
      )}
      {item.children}
      {item.actions}
    </li>
  );
}

function Month({ item }: ItemProps) {
  return (
    <li
      data-level="month"
      data-state={item.state}
      className="flex flex-col gap-3 border-border py-2 not-first:border-t"
    >
      <div className="flex items-start justify-between gap-stack">
        <div className="flex min-w-0 flex-col gap-0.5">
          <Text as="span" variant="label" tone={item.lockedReason ? 'muted' : undefined}>
            {item.period}
          </Text>
          <Expected item={item} />
        </div>
        <Status item={item} />
      </div>
      {item.children}
      {item.actions}
    </li>
  );
}

function Quarter({ folding, headingLevel, item, last }: ItemProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const months = item.items ?? [];
  const holds = months.length > 0 || Boolean(item.children) || Boolean(item.actions);
  const folds = folding !== undefined && holds;
  const open = !folds || folding.isOpen(item.id);
  useSoftFold(() => panelRef.current, open);
  const period = (
    <Text as="span" variant="label" tone={item.lockedReason ? 'muted' : undefined}>
      {item.period}
    </Text>
  );
  return (
    <li
      data-level="quarter"
      data-state={item.state}
      className={cn('flex gap-3', item.nested && 'ms-6')}
    >
      <span aria-hidden="true" className="flex flex-none flex-col items-center">
        <span
          className={cn(
            'flex items-center',
            folding ? 'mt-2 h-tap' : 'h-(--mk-text-style-label-line-height)',
          )}
        >
          <span className={cn('size-3 rounded-full border-2', states[item.state].marker)} />
        </span>
        {!last && <span className="w-px flex-1 bg-border-control" />}
      </span>
      <div className={cn('min-w-0 flex-1', !last && (folding ? 'pb-3' : 'pb-6'))}>
        <div
          className={cn(
            'flex flex-col',
            // On a coloured surface its texts and its state keep the white one they are read on.
            folding ? 'rounded-card border border-border bg-surface px-3 py-2' : 'gap-3',
          )}
        >
          <div
            className={cn(
              'flex justify-between gap-stack',
              folding ? 'items-center' : 'items-start',
            )}
          >
            {folds ? (
              <button
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => {
                  folding.toggle(item.id);
                }}
                className="group flex min-h-tap min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-control text-start transition-control hover:bg-surface-sunken"
              >
                <Icon
                  icon={ChevronDown}
                  tone="muted"
                  className="flex-none transition-control group-aria-expanded:rotate-180"
                />
                {period}
              </button>
            ) : folding ? (
              <span className="flex min-h-tap min-w-0 items-center">{period}</span>
            ) : (
              <span className="flex min-w-0 flex-col gap-0.5">
                {period}
                <Expected item={item} />
              </span>
            )}
            <Status item={item} />
          </div>
          {folding && (
            <div className="flex min-w-0 flex-col gap-0.5 pb-1">
              <Expected item={item} />
            </div>
          )}
          {holds && (
            <div ref={panelRef} id={panelId} hidden={!open}>
              <div className={cn('flex flex-col gap-3', folding && 'pt-2 pb-1')}>
                {months.length > 0 && (
                  <Checkpoints
                    items={months}
                    label={item.period}
                    folding={folding}
                    headingLevel={headingLevel}
                  />
                )}
                {item.children}
                {item.actions}
              </div>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

/**
 * The checkpoints of an objective along the year, in order: each with its period, what is expected
 * at its end and its state in words, and what hangs from it once it can be planned. A half-year
 * holds its quarters and a quarter its months; with `defaultOpenIds` or `openIds` each quarter opens
 * and closes, and what it expects and its state stay in sight.
 */
export function CheckpointTimeline({
  className,
  defaultOpenIds,
  headingLevel = 3,
  items,
  label,
  onOpenChange,
  openIds,
}: CheckpointTimelineProps) {
  const [ownIds, setOwnIds] = useState<readonly string[]>(defaultOpenIds ?? []);
  const shown = openIds ?? ownIds;
  const folding: Folding | undefined =
    openIds === undefined && defaultOpenIds === undefined
      ? undefined
      : {
          isOpen: (id) => shown.includes(id),
          toggle: (id) => {
            const open = !shown.includes(id);
            if (openIds === undefined)
              setOwnIds(open ? [...shown, id] : shown.filter((other) => other !== id));
            onOpenChange?.(id, open);
          },
        };
  return (
    <div className={className}>
      <Checkpoints items={items} label={label} folding={folding} headingLevel={headingLevel} />
    </div>
  );
}
