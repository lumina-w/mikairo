import { Slot } from '@radix-ui/react-slot';
import { ChevronRight, ExternalLink, type LucideIcon } from 'lucide-react';
import {
  Children,
  cloneElement,
  isValidElement,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  useId,
} from 'react';
import { Checkbox } from '@/components/atoms/checkbox/checkbox';
import { Icon } from '@/components/atoms/icon/icon';
import { ProgressBar, type ProgressBarProps } from '@/components/atoms/progress-bar/progress-bar';
import { Switch } from '@/components/atoms/switch/switch';
import { Text } from '@/components/atoms/text/text';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { cn } from '@/lib/cn';
import { type TitleActionProps, TitleButton } from '@/lib/title-button';

export type ListRowControl = 'none' | 'chevron' | 'external' | 'switch' | 'checkbox' | 'button';
export type ListRowElement = 'div' | 'li';

/** The bar under the title: a ProgressBar of the small size, named by the title of the row. */
export type ListRowProgress = Pick<
  ProgressBarProps,
  'disabled' | 'max' | 'pace' | 'tone' | 'value' | 'valueText'
>;

/** What leads the row: an Icon on a tile, or another element such as a CategoryDot. */
export type ListRowLeadingProps =
  | {
      /** A Lucide icon drawn on a 36 px `surface-sunken` tile at the start of the row. */
      icon?: LucideIcon;
      /** Any other element at the start of the row, such as a CategoryDot or an avatar. */
      leading?: never;
    }
  | {
      /** A Lucide icon drawn on a 36 px `surface-sunken` tile at the start of the row. */
      icon?: never;
      /** Any other element at the start of the row, such as a CategoryDot or an avatar. */
      leading?: ReactNode;
    };

/** A row that changes a value: a switch, a checkbox, or a button the product passes. */
interface ListRowFieldProps {
  /** Whether the switch or the checkbox is on, when the product owns the state. */
  checked?: boolean;
  /** Whether the switch or the checkbox starts on, when the row owns the state. */
  defaultChecked?: boolean;
  /** The form field name, inside a form. */
  name?: string;
  /** Runs with the new state when the person turns the switch or the checkbox on or off. */
  onCheckedChange?: (checked: boolean) => void;
}

/**
 * What ends the text of a static row or a row that navigates: a short `value` string, or any
 * `trailing` element, such as a signed CoinAmount; never both.
 */
export type ListRowEndProps =
  | {
      /** A short value at the end of the row, such as "Español" or "Today, 9:38". */
      value?: string;
      trailing?: never;
    }
  | {
      value?: never;
      /**
       * An element at the end of the row, where `value` sits, such as a signed CoinAmount in the
       * shop's activity. It must not be interactive: a row that navigates is already the target.
       */
      trailing?: ReactNode;
    };

/** A row that is itself the control, or whose title names one, opens nothing from its title. */
interface ListRowNoTitleAction {
  onTitleClick?: never;
  titleHint?: never;
}

/** The control at the end of the row, which also decides what the row itself is. */
export type ListRowControlProps =
  | ({
      /**
       * `none` is a static row that may show a `value` or a `trailing` element. `chevron` makes
       * the whole row a link (`href`, or a router link with `asChild`) or a button (`onClick`)
       * with a chevron. `external` makes it a link to another site, opened in a new tab.
       * `switch` and `checkbox` add a control the title names. `button` places the `action` the
       * product passes at the end, after an optional `trailing` element.
       */
      control?: 'none';
    } & ListRowEndProps &
      TitleActionProps)
  | ({
      /** Renders its only child, such as a router's `Link` with its `to`, as the row. */
      asChild?: false;
      control: 'chevron';
      /** The address the row opens. */
      href: string;
      onClick?: never;
    } & ListRowEndProps &
      ListRowNoTitleAction)
  | ({
      asChild: true;
      /** The router link the row renders as, with its `to` and no content. */
      children: ReactElement;
      control: 'chevron';
      href?: never;
      onClick?: never;
    } & ListRowEndProps &
      ListRowNoTitleAction)
  | ({
      asChild?: false;
      control: 'chevron';
      href?: never;
      /** Runs when the person activates the row, such as opening a sheet. */
      onClick: (event: MouseEvent<HTMLButtonElement>) => void;
    } & ListRowEndProps &
      ListRowNoTitleAction)
  | ({
      control: 'external';
      /** Visually hidden text after the title, such as "(opens in a new tab)". */
      externalLabel: string;
      href: string;
      trailing?: never;
      value?: never;
    } & ListRowNoTitleAction)
  | (ListRowFieldProps &
      ListRowNoTitleAction & { control: 'switch' | 'checkbox'; trailing?: never; value?: never })
  | ({
      /** The button at the end of the row, such as a small secondary Button "Sync now". */
      action: ReactElement;
      control: 'button';
      /** An element before the action, such as the CoinAmount of a price. */
      trailing?: ReactNode;
      value?: never;
    } & TitleActionProps);

export type ListRowProps = ListRowLeadingProps &
  ListRowControlProps & {
    /** `li` inside a list (`ul`) of rows, `div` elsewhere. */
    as?: ListRowElement;
    /** Extra classes for layout, such as a margin; never to restyle the row. */
    className?: string;
    /** A second line under the title, such as an email or "Synced 3 min ago". */
    description?: string;
    /**
     * Draws a `border` line above the row unless it is the first child of its container, so a
     * group of rows has a line between each two.
     */
    divider?: boolean;
    /**
     * How far what the row names has come, as a thin bar under its text: the `value` and the `max`
     * of a ProgressBar with its `valueText`, and optionally its `tone`, its `pace` and `disabled`
     * once it can no longer change. Left out when there is nothing to measure.
     */
    progress?: ListRowProgress;
    /** The main text of the row, passed by the product in its language. */
    title: string;
  };

const rowClasses = 'flex w-full min-h-tap items-center gap-stack px-inset-control py-2.5';
const interactiveClasses =
  'cursor-pointer text-start text-fg no-underline transition-control hover:bg-surface-sunken hover:text-fg focus-visible:outline-offset-[calc(var(--mk-border-width-focus)*-1)]';

/**
 * One row of a settings group or a list: an optional leading icon or element, a title, an
 * optional description, and a control at the end. A row that navigates is itself the link or
 * button, so its whole surface is the target; a row with a switch, a checkbox or a button stays
 * static and the title names its control. Every row is at least 44 px high.
 */
export function ListRow(props: ListRowProps) {
  const {
    as: Root = 'div',
    className,
    description,
    divider = false,
    icon,
    leading,
    progress,
    title,
  } = props;
  const control = props.control ?? 'none';
  const generatedId = useId();
  const controlId = `${generatedId}-control`;
  const descriptionId = `${generatedId}-description`;
  const fieldProps: ListRowFieldProps | undefined =
    props.control === 'switch' || props.control === 'checkbox' ? props : undefined;
  const field = fieldProps !== undefined;
  const value = 'value' in props ? props.value : undefined;
  const trailing = 'trailing' in props ? props.trailing : undefined;

  const start = icon ? (
    <span
      data-part="icon"
      className="grid size-control-sm shrink-0 place-items-center rounded-control bg-surface-sunken text-fg-muted"
    >
      <Icon icon={icon} />
    </span>
  ) : leading ? (
    <span data-part="leading" className="inline-flex shrink-0 items-center">
      {leading}
    </span>
  ) : null;

  // Only a static row or one with a button can open something from its title.
  const opens = props.onTitleClick ? props : undefined;
  const titleText = (
    <Text as="span" variant="label">
      {opens ? (
        <TitleButton title={title} hint={opens.titleHint} onClick={opens.onTitleClick} />
      ) : (
        title
      )}
      {props.control === 'external' && (
        <>
          {' '}
          <VisuallyHidden>{props.externalLabel}</VisuallyHidden>
        </>
      )}
    </Text>
  );
  const text = (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      {/* The title names the switch or the checkbox, and a click on it turns the control. */}
      {field ? (
        <label htmlFor={controlId} className="cursor-pointer">
          {titleText}
        </label>
      ) : (
        titleText
      )}
      {description && (
        <Text as="span" variant="caption" tone="muted" id={descriptionId}>
          {description}
        </Text>
      )}
      {progress && (
        <span data-part="progress" className="block pt-1.5">
          {/* A link or a button reads its words as its name, so there the bar is only drawn. */}
          {control === 'chevron' || control === 'external' ? (
            <>
              <span aria-hidden="true" className="block">
                <ProgressBar {...progress} size="sm" label={title} />
              </span>{' '}
              <VisuallyHidden>{progress.valueText}</VisuallyHidden>
            </>
          ) : (
            <ProgressBar {...progress} size="sm" label={title} />
          )}
        </span>
      )}
    </span>
  );

  const end = (
    <>
      {value && (
        <Text
          as="span"
          variant="bodySm"
          tone="muted"
          data-part="value"
          className="shrink-0 whitespace-nowrap tabular-nums"
        >
          {value}
        </Text>
      )}
      {trailing != null && trailing !== false && (
        <span data-part="trailing" className="inline-flex shrink-0 items-center">
          {trailing}
        </span>
      )}
      {control === 'chevron' && (
        <Icon icon={ChevronRight} tone="subtle" className="rtl:-scale-x-100" />
      )}
      {control === 'external' && <Icon icon={ExternalLink} size="sm" tone="subtle" />}
      {props.control === 'switch' && (
        <Switch
          id={controlId}
          label={title}
          hideLabel
          aria-describedby={description ? descriptionId : undefined}
          checked={fieldProps?.checked}
          defaultChecked={fieldProps?.defaultChecked}
          name={fieldProps?.name}
          onCheckedChange={fieldProps?.onCheckedChange}
        />
      )}
      {props.control === 'button' && <span className="inline-flex shrink-0">{props.action}</span>}
    </>
  );

  const content = (
    <>
      {props.control === 'checkbox' && (
        <Checkbox
          id={controlId}
          aria-describedby={description ? descriptionId : undefined}
          checked={fieldProps?.checked}
          defaultChecked={fieldProps?.defaultChecked}
          name={fieldProps?.name}
          onChange={(event) => fieldProps?.onCheckedChange?.(event.target.checked)}
          // The 44 px hit area of the box sits inside the row padding.
          className="-my-2.5 -ms-2"
        />
      )}
      {start}
      {text}
      {end}
    </>
  );

  let row: ReactNode;
  if (props.control === 'chevron' && props.asChild) {
    const child = Children.only(props.children);
    row = (
      <Slot className={cn(rowClasses, interactiveClasses)}>
        {isValidElement(child) ? cloneElement(child, undefined, content) : child}
      </Slot>
    );
  } else if (props.control === 'chevron' && props.href !== undefined) {
    row = (
      <a href={props.href} className={cn(rowClasses, interactiveClasses)}>
        {content}
      </a>
    );
  } else if (props.control === 'chevron') {
    row = (
      <button type="button" onClick={props.onClick} className={cn(rowClasses, interactiveClasses)}>
        {content}
      </button>
    );
  } else if (props.control === 'external') {
    row = (
      <a
        href={props.href}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(rowClasses, interactiveClasses)}
      >
        {content}
      </a>
    );
  } else {
    row = <div className={rowClasses}>{content}</div>;
  }

  return (
    <Root
      data-control={control}
      className={cn('flex list-none', divider && 'border-border not-first:border-t', className)}
    >
      {row}
    </Root>
  );
}
