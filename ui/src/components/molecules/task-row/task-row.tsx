import { CalendarClock, Ellipsis } from 'lucide-react';
import { type PointerEvent, type ReactElement, type ReactNode, useId, useState } from 'react';
import { Checkbox } from '@/components/atoms/checkbox/checkbox';
import { DragHandle, type DragHandleDirection } from '@/components/atoms/drag-handle/drag-handle';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Link } from '@/components/atoms/link/link';
import { StatusPill } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';
import { Menu, type MenuItem } from '@/components/molecules/menu/menu';
import { cn } from '@/lib/cn';
import { type TitleActionProps, TitleButton } from '@/lib/title-button';

export type TaskRowElement = 'div' | 'li';

/** The drag handle of the task, which moves it in its list with a pointer or the arrow keys. */
export interface TaskRowMove {
  /** How to move the task with the keyboard, read as the handle's description. */
  instructions: string;
  /** The name of the handle, with the task in it, such as "Move Book the flights". */
  label: string;
  /** Runs with `up` or `down` when the person presses an arrow key on the handle. */
  onMove: (direction: DragHandleDirection) => void;
  /** Runs when a pointer presses the handle, so the list can start dragging the task. */
  onPointerDown?: (event: PointerEvent<HTMLButtonElement>) => void;
}

/** The menu of the task, such as Edit, Move up, Move down and Delete. */
export type TaskRowActionsProps =
  | {
      /** The actions of the task's menu, built by the product; left out, the task has no menu. */
      actions?: never;
      /** Names the menu and its button, with the task in it, such as "Actions for Book the flights". */
      actionsLabel?: never;
    }
  | {
      actions: MenuItem[];
      actionsLabel: string;
    };

/**
 * Editable, blocked for now with the reason, or read only (a closed list: no handle and no menu,
 * the checkbox says why).
 */
export type TaskRowEditProps =
  | {
      /** Blocks the checkbox, the handle and the menu for a while; it needs `disabledReason`. */
      disabled?: false;
      /** Why the task cannot change now, such as "Saving the order". */
      disabledReason?: never;
      /** Shows the task without the handle and the menu, such as once its period is over. */
      readOnly?: false;
      /** Why the task cannot change, shown on the checkbox, such as "The period is over". */
      readOnlyReason?: never;
    }
  | {
      disabled: true;
      disabledReason: string;
      readOnly?: false;
      readOnlyReason?: never;
    }
  | {
      disabled?: false;
      disabledReason?: never;
      readOnly: true;
      readOnlyReason: string;
    };

export type TaskRowProps = TaskRowActionsProps &
  TaskRowEditProps &
  TitleActionProps & {
    /** `li` inside a list (`ul`) of tasks, `div` elsewhere. */
    as?: TaskRowElement;
    /**
     * The link to the objective or the goal the task belongs to, where a list mixes several:
     * the router link or anchor of the product, which takes the look of the row.
     */
    belongsTo?: ReactElement<{ children?: ReactNode }>;
    /** Extra classes for layout, such as a margin; never to restyle the row. */
    className?: string;
    /** The day of the task in words: when it is due, or when it was done. */
    dateLabel?: string;
    /** The machine-readable day or instant behind `dateLabel`, such as `2027-02-14`. */
    dateTime?: string;
    /** Whether the task is done when it is uncontrolled. */
    defaultDone?: boolean;
    /** Draws a `border` line above the row unless it is the first child of its container. */
    divider?: boolean;
    /** Whether the task is done, when the product owns the state; pair it with `onDoneChange`. */
    done?: boolean;
    /** The mark of a task past its day, such as "Late"; it leaves the row once the task is done. */
    lateLabel?: string;
    /** The drag handle of the task; left out, the task cannot be moved. */
    move?: TaskRowMove;
    /** Runs with the new state when the person checks or unchecks the task. */
    onDoneChange?: (done: boolean) => void;
    /** What has to be done (`Task.title`), 1 to 120 characters; it names the checkbox. */
    title: string;
  };

/**
 * One task of a checkpoint or a goal, something done once: a checkbox named by the title marks it
 * done, and a line under it says its day, whether it is late and what it belongs to. A drag
 * handle moves it and a menu holds its actions. In a closed list the row is read only. With
 * `onTitleClick` the title is a button that opens the detail, and only the checkbox ticks the task.
 */
export function TaskRow(props: TaskRowProps) {
  const {
    as: Root = 'div',
    belongsTo,
    className,
    dateLabel,
    dateTime,
    defaultDone,
    divider = false,
    done,
    lateLabel,
    move,
    onDoneChange,
    title,
  } = props;
  const baseId = useId();
  const checkboxId = `${baseId}-done`;
  const detailId = `${baseId}-detail`;
  const reason = props.disabled
    ? props.disabledReason
    : props.readOnly
      ? props.readOnlyReason
      : undefined;
  const blocked = reason ? { disabled: true as const, disabledReason: reason } : {};
  const editable = !props.readOnly;
  const [ownDone, setOwnDone] = useState(defaultDone ?? false);
  const isDone = done ?? ownDone;
  const late = isDone ? undefined : lateLabel;
  const hasDetail = Boolean(late || dateLabel);

  return (
    <Root
      data-done={isDone || undefined}
      data-late={late ? true : undefined}
      className={cn(
        'flex min-h-tap list-none items-start gap-1',
        divider && 'border-border not-first:border-t',
        className,
      )}
    >
      {editable && move && (
        <DragHandle
          {...blocked}
          aria-label={move.label}
          instructions={move.instructions}
          onMove={move.onMove}
          onPointerDown={move.onPointerDown}
        />
      )}
      <Checkbox
        {...blocked}
        id={checkboxId}
        // A title that is a button cannot label the checkbox, so the checkbox takes its words.
        aria-label={props.onTitleClick ? title : undefined}
        checked={isDone}
        aria-describedby={hasDetail ? detailId : undefined}
        onChange={(event) => {
          const next = event.currentTarget.checked;
          if (done === undefined) setOwnDone(next);
          onDoneChange?.(next);
        }}
      />
      <span className="flex min-h-tap min-w-0 flex-1 flex-col justify-center gap-1 py-2.5">
        {props.onTitleClick ? (
          <TitleButton
            title={title}
            hint={props.titleHint}
            hitArea={!belongsTo}
            onClick={props.onTitleClick}
            className={cn(
              'max-w-full self-start text-style-body',
              isDone ? 'text-fg-muted line-through' : 'text-fg',
            )}
          />
        ) : (
          <label
            htmlFor={checkboxId}
            className={cn(
              'break-words text-style-body transition-control',
              isDone ? 'text-fg-muted line-through' : 'text-fg',
              reason ? 'cursor-not-allowed' : 'cursor-pointer',
            )}
          >
            {title}
          </label>
        )}
        {(hasDetail || belongsTo) && (
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            {hasDetail && (
              <span id={detailId} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                {late && (
                  <StatusPill icon={CalendarClock} tone="warning">
                    {late}
                  </StatusPill>
                )}{' '}
                {dateLabel && (
                  <Text as="span" variant="caption" tone="muted">
                    <time dateTime={dateTime}>{dateLabel}</time>
                  </Text>
                )}
              </span>
            )}
            {belongsTo && (
              <Link
                asChild
                className="inline-flex min-h-6 min-w-0 items-center break-words text-style-caption"
              >
                {belongsTo}
              </Link>
            )}
          </span>
        )}
      </span>
      {editable &&
        props.actions &&
        (reason ? (
          <IconButton icon={Ellipsis} aria-label={props.actionsLabel} {...blocked} />
        ) : (
          <Menu
            label={props.actionsLabel}
            items={props.actions}
            trigger={<IconButton icon={Ellipsis} aria-label={props.actionsLabel} />}
          />
        ))}
    </Root>
  );
}
