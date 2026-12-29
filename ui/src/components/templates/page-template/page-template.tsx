import { useEffect, useRef, type ReactNode } from 'react';
import { Text } from '@/components/atoms/text/text';
import { EmptyState, type EmptyStateProps } from '@/components/molecules/empty-state/empty-state';
import { cn } from '@/lib/cn';

/** An EmptyState at the size and heading level of a page. */
export type PageTemplateEmptyState = Omit<EmptyStateProps, 'headingLevel' | 'size'>;

export interface PageTemplateProps {
  /**
   * The page's one way to create something, such as a primary "New habit", at the end of the title
   * line. Hidden while `emptyState` shows its own button.
   */
  actions?: ReactNode;
  /** The content of the page, under its title; with `emptyState`, only what stays above it. */
  children?: ReactNode;
  /** Extra classes for layout, such as a width; never to restyle the page. */
  className?: string;
  /** One sentence under the title, such as what the page is for. */
  description?: string;
  /** The text of the browser tab, such as "Settings · Mi Kairo"; the product composes it. */
  documentTitle?: string;
  /**
   * What a page with nothing to show yet says after its content: a drawing, a title, an
   * explanation and one button. It takes the place of `actions`.
   */
  emptyState?: PageTemplateEmptyState;
  /**
   * Moves the focus to the title when the page opens, so a screen reader starts at the new page
   * after a navigation. The product turns it on for navigations, never for the first load.
   */
  focusTitle?: boolean;
  /**
   * Hides the title and the description from sight and keeps them for assistive technology, when
   * the design has none. The actions stay in sight.
   */
  hideTitle?: boolean;
  /** The name of the page, its only `h1`, such as "Settings". */
  title: string;
  /** Lets the actions wrap under the title when both do not fit, instead of narrowing the title. */
  wrapActions?: boolean;
}

/**
 * The frame of every page inside the AppShell: the page's only heading with an optional
 * description and actions, then its content. It sets the browser tab text and, after a navigation,
 * moves the focus to the heading.
 */
export function PageTemplate({
  actions,
  children,
  className,
  description,
  documentTitle,
  emptyState,
  focusTitle = false,
  hideTitle = false,
  title,
  wrapActions = false,
}: PageTemplateProps) {
  const shownActions = emptyState ? undefined : actions;
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focusTitle) headingRef.current?.focus();
  }, [focusTitle]);

  return (
    <div
      className={cn(
        // A template that scrolls its own content takes the height the AppShell leaves.
        'flex flex-col gap-4 md:has-data-[scroll=content]:min-h-0 md:has-data-[scroll=content]:flex-1',
        className,
      )}
    >
      {documentTitle && <title>{documentTitle}</title>}
      {/* A hidden title keeps the actions in sight: a focusable control never goes invisible. */}
      <div
        data-part="header"
        className={cn(
          'flex flex-wrap items-start gap-3',
          hideTitle && (shownActions ? 'justify-end' : 'sr-only'),
        )}
      >
        <div
          className={cn(
            'min-w-0',
            wrapActions ? 'flex-auto' : 'flex-1',
            hideTitle && !!shownActions && 'sr-only',
          )}
        >
          {/* A plain h1, since the focus after a navigation needs its ref. */}
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="m-0 text-style-heading-1 text-fg focus:outline-none"
          >
            {title}
          </h1>
          {description && (
            <Text as="p" variant="bodySm" tone="muted" className="mt-1">
              {description}
            </Text>
          )}
        </div>
        {shownActions && (
          <div data-part="actions" className="flex flex-none flex-wrap items-center gap-2">
            {shownActions}
          </div>
        )}
      </div>
      {children}
      {emptyState && <EmptyState {...emptyState} />}
    </div>
  );
}
