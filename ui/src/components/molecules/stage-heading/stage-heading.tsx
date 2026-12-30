import { ChevronRight, Ellipsis } from 'lucide-react';
import type { PointerEvent } from 'react';
import { DragHandle, type DragHandleDirection } from '@/components/atoms/drag-handle/drag-handle';
import { Icon } from '@/components/atoms/icon/icon';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { InlineTextField } from '@/components/molecules/inline-text-field/inline-text-field';
import { Menu, type MenuItem } from '@/components/molecules/menu/menu';
import { cn } from '@/lib/cn';
import { useSoftFold } from '@/lib/soft-changes';

export type StageHeadingLevel = 2 | 3 | 4 | 5 | 6;

/** The drag handle of the stage, which moves it among the stages with a pointer or the arrows. */
export interface StageHeadingMove {
  /** How to move the stage with the keyboard, read as the handle's description. */
  instructions: string;
  /** The name of the handle, with the stage in it, such as "Move Research". */
  label: string;
  /** Runs with `up` or `down` when the person presses an arrow key on the handle. */
  onMove: (direction: DragHandleDirection) => void;
  /** Runs when a pointer presses the handle, so the list can start dragging the stage. */
  onPointerDown?: (event: PointerEvent<HTMLButtonElement>) => void;
}

/** The texts of the field that renames the stage in place, translated by the product. */
export interface StageHeadingRenameField {
  /** Names the cancel button of the field, such as "Cancel". */
  cancelLabel: string;
  /** The accessible text of the counter, such as "8 of 80 characters". */
  counterLabel: (length: number, maxLength: number) => string;
  /** A message from the product that refuses the title, shown under the field and announced. */
  error?: string;
  /** A short visible hint under the field, such as "Enter saves it, Esc cancels". */
  helper?: string;
  /** Names the field, with the stage in it, such as "Rename Research". */
  label: string;
  /** The most characters of a stage title; 80 by default, as the API takes. */
  maxLength?: number;
  /** An example of a title in `fg-subtle`, such as "Stage name". */
  placeholder: string;
  /** Names the save button of the field, such as "Save". */
  saveLabel: string;
  /** Shown as an error when Enter is pressed with a blank title. */
  tooShortMessage: string;
}

/** The stage folds its items away, or always shows them. */
export type StageHeadingCollapseProps =
  | {
      /** The `id` of the element that holds the stage's items, which the toggle shows and hides. */
      controls?: never;
      /** Whether the stage's items show; with `controls` and `onExpandedChange` it folds them. */
      expanded?: never;
      /** Runs with the new state when the person folds or unfolds the stage. */
      onExpandedChange?: never;
    }
  | {
      controls: string;
      expanded: boolean;
      onExpandedChange: (expanded: boolean) => void;
    };

/** The pending count of the stage, with its words for assistive technology. */
export type StageHeadingCountProps =
  | {
      /** How many pending items the stage holds, formatted with `locale` after the title. */
      count?: never;
      /** The count in words, from the formatted number, such as `(n) => \`${n} pending items\``. */
      countLabel?: never;
    }
  | {
      count: number;
      countLabel: (formatted: string) => string;
    };

/** The menu of the stage, such as Rename, Move up, Move down and Delete. */
export type StageHeadingActionsProps =
  | {
      /** The actions of the stage's menu, built by the product; left out, the stage has no menu. */
      actions?: never;
      /** Names the menu and its button, with the stage in it, such as "Actions for Research". */
      actionsLabel?: never;
    }
  | {
      actions: MenuItem[];
      actionsLabel: string;
    };

/** Offline, the handle and the menu stay in place and focusable, and say why they do nothing. */
export type StageHeadingDisabledProps =
  | {
      /** Blocks the handle and the menu, such as offline; it then needs `disabledReason`. */
      disabled?: false;
      /** Why the stage cannot be edited now, such as "Connect to edit the backlog". */
      disabledReason?: never;
    }
  | {
      disabled: true;
      disabledReason: string;
    };

/** The title shows, or a field renames it in place. */
export type StageHeadingRenameProps =
  | {
      /** Runs on Enter with the new title, trimmed. */
      onRename?: (title: string) => void;
      /** Runs on Escape; the product leaves the rename then. */
      onRenameCancel?: () => void;
      /** The texts of the rename field. */
      renameField?: StageHeadingRenameField;
      /** Shows the rename field in place of the title, with the focus in it and the title selected. */
      renaming?: false;
    }
  | {
      onRename: (title: string) => void;
      onRenameCancel: () => void;
      renameField: StageHeadingRenameField;
      renaming: true;
    };

export type StageHeadingProps = StageHeadingActionsProps &
  StageHeadingCollapseProps &
  StageHeadingCountProps &
  StageHeadingDisabledProps &
  StageHeadingRenameProps & {
    /** Extra classes for layout, such as a margin; never to restyle the heading. */
    className?: string;
    /** The heading level in the page's outline; 3 by default, under the tab's own heading. */
    level?: StageHeadingLevel;
    /** The BCP 47 locale that formats `count`, such as `es-CO`; the browser's by default. */
    locale?: string;
    /** The drag handle of the stage; left out, the stage cannot be moved, such as when archived. */
    move?: StageHeadingMove;
    /** The title of the stage (`BacklogStage.title`), 1 to 80 characters. */
    title: string;
  };

/**
 * The heading of one stage of a backlog: its title and pending count, a toggle that folds its
 * items away, a drag handle that moves it, and a menu with its actions. Rename swaps the title for
 * an inline field. Offline, the handle and the menu stay focusable and say why they do nothing.
 */
export function StageHeading(props: StageHeadingProps) {
  const { className, level = 3, locale, move, title } = props;
  const Heading = `h${level}` as const;
  const reason = props.disabled ? props.disabledReason : undefined;
  const blocked = reason ? { disabled: true as const, disabledReason: reason } : {};
  // The items stay in the page while they are folded, in the element `controls` names.
  useSoftFold(
    () => (props.controls ? document.getElementById(props.controls) : null),
    props.controls ? props.expanded : undefined,
  );

  if (props.renaming) {
    const field = props.renameField;
    return (
      <div className={cn('flex min-h-tap items-start py-1', className)}>
        <InlineTextField
          mode="rename"
          saveLabel={field.saveLabel}
          cancelLabel={field.cancelLabel}
          className="min-w-0 flex-1"
          defaultValue={title}
          label={field.label}
          placeholder={field.placeholder}
          counterLabel={field.counterLabel}
          tooShortMessage={field.tooShortMessage}
          helper={field.helper}
          error={field.error}
          maxLength={field.maxLength ?? 80}
          locale={locale}
          onSubmit={props.onRename}
          onCancel={props.onRenameCancel}
        />
      </div>
    );
  }

  const count =
    props.countLabel && props.count !== undefined && Number.isFinite(props.count)
      ? new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Math.trunc(props.count))
      : undefined;
  const content = (
    <>
      <span className="min-w-0 truncate">{title}</span>
      {count !== undefined && props.countLabel && (
        <>
          {/* Keeps a space between the title and the count in the accessible name. */}{' '}
          <span className="shrink-0 text-style-body-sm text-fg-muted tabular-nums">
            <span aria-hidden="true">{count}</span>
            <VisuallyHidden>{props.countLabel(count)}</VisuallyHidden>
          </span>
        </>
      )}
    </>
  );

  return (
    <div
      data-collapsed={props.controls && !props.expanded ? true : undefined}
      className={cn('flex min-h-tap items-center gap-1', className)}
    >
      {move && (
        <DragHandle
          {...blocked}
          aria-label={move.label}
          instructions={move.instructions}
          onMove={move.onMove}
          onPointerDown={move.onPointerDown}
        />
      )}
      <Heading className="m-0 flex min-w-0 flex-1 text-style-title text-fg">
        {props.controls ? (
          <button
            type="button"
            aria-expanded={props.expanded}
            aria-controls={props.controls}
            className="group flex min-h-tap w-full min-w-0 cursor-pointer items-center gap-2 rounded-control px-2 text-left transition-control hover:bg-surface-sunken"
            onClick={() => props.onExpandedChange(!props.expanded)}
          >
            <Icon
              icon={ChevronRight}
              size="md"
              tone="muted"
              className="shrink-0 transition-control group-aria-expanded:rotate-90"
            />
            {content}
          </button>
        ) : (
          <span className="flex min-h-tap min-w-0 items-center gap-2 px-2">{content}</span>
        )}
      </Heading>
      {props.actions &&
        (reason ? (
          <IconButton icon={Ellipsis} aria-label={props.actionsLabel} {...blocked} />
        ) : (
          <Menu
            label={props.actionsLabel}
            items={props.actions}
            trigger={<IconButton icon={Ellipsis} aria-label={props.actionsLabel} />}
          />
        ))}
    </div>
  );
}
