import type { FormHTMLAttributes, HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export type StackAlign = 'start' | 'center' | 'end' | 'stretch';
export type StackColumns = 1 | 2 | 3;
export type StackDirection = 'vertical' | 'horizontal';
export type StackElement = 'div' | 'form' | 'section' | 'fieldset' | 'ul' | 'ol' | 'li';
export type StackGap = 1 | 2 | 3 | 4 | 5 | 6 | 8;
export type StackJustify = 'start' | 'center' | 'end' | 'between';

export interface StackProps
  extends
    HTMLAttributes<HTMLElement>,
    Pick<FormHTMLAttributes<HTMLFormElement>, 'action' | 'autoComplete' | 'method' | 'noValidate'> {
  /** Where the items sit across the stack: full width (or height) by default. */
  align?: StackAlign;
  /** The element: a `form` for a form, a list for list items; a `div` by default. */
  as?: StackElement;
  /**
   * The columns of a vertical stack: `2` keeps one column below 768 px of the space it has and
   * lays two equal columns from there (`@tablet`), such as a list of habit cards; `3`
   * is for short texts and lays three from 480 px (`@regular`). One by default.
   */
  columns?: StackColumns;
  /** Lays the items out in a column (`vertical`) or a row (`horizontal`). */
  direction?: StackDirection;
  /** The space between items, a step of the spacing scale: 4 is `space-4`, 16 px. */
  gap?: StackGap;
  /** Where the items sit along the stack; `between` pushes them to both ends. */
  justify?: StackJustify;
  /** Lets a horizontal stack wrap its items onto more rows when they do not fit. */
  wrap?: boolean;
}

const gapClasses: Record<StackGap, string> = {
  1: 'gap-1',
  2: 'gap-2',
  3: 'gap-3',
  4: 'gap-4',
  5: 'gap-5',
  6: 'gap-6',
  8: 'gap-8',
};

/** Literal class names, so the Tailwind scanner keeps every one of them. */
const columnClasses: Record<Exclude<StackColumns, 1>, string> = {
  2: '@tablet:grid-cols-2',
  3: '@regular:grid-cols-3',
};

const alignClasses: Record<StackAlign, string> = {
  center: 'items-center',
  end: 'items-end',
  start: 'items-start',
  stretch: 'items-stretch',
};

const justifyClasses: Record<StackJustify, string> = {
  between: 'justify-between',
  center: 'justify-center',
  end: 'justify-end',
  start: 'justify-start',
};

/**
 * Lays its children out in a column or a row with a gap from the spacing scale, so a screen
 * spaces fields, actions and sections without classes of its own. It adds no role: the element
 * chosen with `as` carries the semantics, and a list keeps its list role.
 */
export function Stack({
  align = 'stretch',
  as = 'div',
  className,
  columns = 1,
  direction = 'vertical',
  gap = 4,
  justify = 'start',
  wrap = false,
  ...props
}: StackProps) {
  // Every element of `as` takes the same attributes here; typing it as one keeps JSX simple.
  const Element = as as 'div';
  const gridClasses = cn(
    'm-0 grid min-w-0 list-none grid-cols-1 border-0 p-0',
    columns !== 1 && columnClasses[columns],
    gapClasses[gap],
    alignClasses[align],
    className,
  );
  if (columns !== 1 && direction === 'vertical' && as === 'li')
    // A list item must stay the child of its list, so the item is the container and the grid
    // sits inside it.
    return (
      <li
        data-direction={direction}
        data-columns={columns}
        className="@container min-w-0"
        {...props}
      >
        <div className={gridClasses}>{props.children}</div>
      </li>
    );
  if (columns !== 1 && direction === 'vertical')
    // A container query reads the width of an ancestor, so the grid sits in its own container.
    return (
      <div className="@container min-w-0">
        <Element
          data-direction={direction}
          data-columns={columns}
          className={gridClasses}
          {...props}
        />
      </div>
    );
  return (
    <Element
      data-direction={direction}
      className={cn(
        'm-0 flex min-w-0 list-none border-0 p-0',
        direction === 'vertical' ? 'flex-col' : 'flex-row',
        wrap && direction === 'horizontal' && 'flex-wrap',
        gapClasses[gap],
        alignClasses[align],
        justifyClasses[justify],
        className,
      )}
      {...props}
    />
  );
}
