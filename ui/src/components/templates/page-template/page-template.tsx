import { useEffect, useRef, type ReactNode } from 'react';
import { Text } from '@/components/atoms/text/text';
import { EmptyState, type EmptyStateProps } from '@/components/molecules/empty-state/empty-state';
import { PageSectionMenu } from '@/components/templates/page-template/page-section-menu';
import { cn } from '@/lib/cn';

/** An EmptyState at the size and heading level of a page. */
export type PageTemplateEmptyState = Omit<EmptyStateProps, 'headingLevel' | 'size'>;

export interface PageTemplateProps {
  /**
   * The page's one way to create something, such as a primary "New habit", at the end of the title
   * line, after the section menu. Hidden while `emptyState` shows its own button.
   */
  actions?: ReactNode;
  /**
   * Where the page sits, a Breadcrumb, under the title and the description. It stays in sight with
   * them while the content scrolls, so it never goes in the content (owner, 31-12-2026).
   */
  breadcrumb?: ReactNode;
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
   * the design has none. The breadcrumb and the actions stay in sight.
   */
  hideTitle?: boolean;
  /**
   * The page's own SectionMenu, for one that knows more than its titles, such as the progress of each
   * section. It takes the place of the one `sectionMenuLabel` turns on.
   */
  sectionMenu?: ReactNode;
  /**
   * Turns on the menu of the sections and names it, such as "Go to a section". The page builds it
   * from the `h2` and `h3` of its content; with fewer than two there is no menu.
   */
  sectionMenuLabel?: string;
  /** The name of the page, its only `h1`, such as "Settings". */
  title: string;
  /** Lets the actions wrap under the title when both do not fit, instead of narrowing the title. */
  wrapActions?: boolean;
}

/**
 * The frame of every page inside the AppShell: the page's only heading with an optional
 * description and breadcrumb, the menu of its sections and actions, then its content. It sets the
 * browser tab text and, after a navigation, moves the focus to the heading. The title line stays in
 * sight, under the AppHeader, while the content scrolls behind it.
 */
export function PageTemplate({
  actions,
  breadcrumb,
  children,
  className,
  description,
  documentTitle,
  emptyState,
  focusTitle = false,
  hideTitle = false,
  sectionMenu,
  sectionMenuLabel,
  title,
  wrapActions = false,
}: PageTemplateProps) {
  const shownActions = emptyState ? undefined : actions;
  const pageRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const menu =
    sectionMenu ??
    (sectionMenuLabel ? <PageSectionMenu label={sectionMenuLabel} pageRef={pageRef} /> : undefined);
  const tools = !!shownActions || !!menu;
  const sticky = !hideTitle || tools || !!breadcrumb;

  useEffect(() => {
    if (focusTitle) headingRef.current?.focus();
  }, [focusTitle]);

  // The title wraps, so only its measured height tells where the content in sight starts.
  useEffect(() => {
    const page = pageRef.current;
    const header = headerRef.current;
    if (!page || !header || !sticky) return;
    const observer = new ResizeObserver(() =>
      page.style.setProperty('--page-header', `${header.offsetHeight}px`),
    );
    observer.observe(header);
    return () => {
      observer.disconnect();
      page.style.removeProperty('--page-header');
    };
  }, [sticky]);

  return (
    <div
      ref={pageRef}
      className={cn(
        // What takes the focus or a scroll in the content stops under the title line, never behind
        // it. A `scroll-padding` would move the page when a control of the title line takes the focus.
        '[--page-stop:calc(var(--page-under,0px)-var(--page-top,var(--mk-space-2))+var(--mk-space-2))]',
        '[&>[data-part=header]~*]:scroll-mt-[calc(var(--page-stop)+var(--page-header,0px)+var(--mk-space-2))] [&>[data-part=header]~*_*]:scroll-mt-[calc(var(--page-stop)+var(--page-header,0px)+var(--mk-space-2))]',
        // A template that scrolls its own content takes the height the AppShell leaves.
        'flex flex-col gap-4 md:has-data-[scroll=content]:min-h-0 md:has-data-[scroll=content]:flex-1',
        className,
      )}
    >
      {documentTitle && <title>{documentTitle}</title>}
      {/* A hidden title keeps the actions in sight: a focusable control never goes invisible. */}
      <div
        ref={headerRef}
        data-part="header"
        className={cn(
          'flex flex-wrap items-start gap-3',
          // Sticky under the AppHeader and one layer below it, with the page background over the
          // whole width of the content, its sides and the space behind the AppHeader included.
          sticky &&
            "sticky top-(--page-stop) z-[calc(var(--mk-z-index-header)-1)] mx-[calc(var(--page-gutter,0px)*-1)] mt-[calc(var(--page-top,0px)*-1)] -mb-2 bg-bg px-[var(--page-gutter,0px)] pt-[var(--page-top,0px)] pb-2 before:absolute before:inset-x-0 before:bottom-full before:h-[var(--page-under,0px)] before:bg-bg before:content-['']",
          hideTitle && !breadcrumb && (tools ? 'justify-end' : 'sr-only'),
        )}
      >
        <div
          className={cn(
            // Down to its longest word; without room for it the tools go under the title.
            'max-w-full min-w-min',
            wrapActions ? 'flex-auto' : 'flex-1',
            hideTitle && tools && !breadcrumb && 'sr-only',
          )}
        >
          {/* A plain h1, since the focus after a navigation needs its ref. */}
          <h1
            ref={headingRef}
            tabIndex={-1}
            className={cn(
              'm-0 text-style-heading-1 text-fg focus:outline-none',
              hideTitle && !!breadcrumb && 'sr-only',
            )}
          >
            {title}
          </h1>
          {description && (
            <Text
              as="p"
              variant="bodySm"
              tone="muted"
              className={cn('mt-1', hideTitle && !!breadcrumb && 'sr-only')}
            >
              {description}
            </Text>
          )}
          {breadcrumb && (
            <div data-part="breadcrumb" className={cn(!hideTitle && 'mt-1')}>
              {breadcrumb}
            </div>
          )}
        </div>
        {tools && (
          <div
            data-part="actions"
            className="ms-auto flex max-w-full flex-none flex-wrap items-center justify-end gap-2 empty:hidden"
          >
            {menu}
            {shownActions}
          </div>
        )}
      </div>
      {children}
      {emptyState && <EmptyState {...emptyState} />}
    </div>
  );
}
