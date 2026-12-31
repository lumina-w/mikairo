import { CircleCheck, CircleX, Hourglass, Lock, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { StatusPill, type StatusPillTone } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

/** The `state` of a checkpoint, as the API's `CheckpointState` sends it. */
export type CheckpointTimelineState = 'locked' | 'missed' | 'open' | 'reached';

export interface CheckpointTimelineItem {
  /** What can be done with the checkpoint, such as a Button that plans it. */
  actions?: ReactNode;
  /** What hangs from the checkpoint, such as its goal and its habits in ListRows. */
  children?: ReactNode;
  /** What is expected at its end, such as "$600,000 saved". */
  expected: string;
  /** Identifies the checkpoint in the list. */
  id: string;
  /** Its actions in one Menu, at the end of its first line, after the state. */
  menu?: ReactNode;
  /** Indents a quarter under the half-year that holds it. */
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
  /** The checkpoints in the order of the year, a half-year before its quarters. */
  items: readonly CheckpointTimelineItem[];
  /** Names the list, such as "Checkpoints of the year". */
  label: string;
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

/**
 * The checkpoints of an objective along the year, in order: each with its period, what is expected
 * at its end and its state in words, and what hangs from it once it can be planned.
 */
export function CheckpointTimeline({ className, items, label }: CheckpointTimelineProps) {
  return (
    <ol aria-label={label} className={cn('m-0 flex list-none flex-col p-0', className)}>
      {items.map((item) => {
        const { icon, marker, tone } = states[item.state];
        return (
          <li
            key={item.id}
            data-state={item.state}
            className={cn('group flex gap-3', item.nested && 'ms-6')}
          >
            <span aria-hidden="true" className="flex flex-none flex-col items-center">
              <span className="flex h-(--mk-text-style-label-line-height) items-center">
                <span className={cn('size-3 rounded-full border-2', marker)} />
              </span>
              <span className="w-px flex-1 bg-border group-last:hidden" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-3 pb-6 group-last:pb-0">
              <div className="flex items-start justify-between gap-stack">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <Text as="span" variant="label">
                    {item.period}
                  </Text>
                  <Text as="span" variant="bodySm" className="break-words tabular-nums">
                    {item.expected}
                  </Text>
                  {item.note && (
                    <Text as="span" variant="caption" tone="muted" className="tabular-nums">
                      {item.note}
                    </Text>
                  )}
                </div>
                <span className="flex flex-none items-center gap-1">
                  <StatusPill icon={icon} tone={tone}>
                    {item.stateLabel}
                  </StatusPill>
                  {item.menu}
                </span>
              </div>
              {item.children}
              {item.actions}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
