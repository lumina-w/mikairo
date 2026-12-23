import { useEffect, useRef, type ReactNode } from 'react';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export interface PageTemplateProps {
  /** Buttons at the end of the title line, such as a small primary "New habit". */
  actions?: ReactNode;
  /** The content of the page, under its title. */
  children: ReactNode;
  /** Extra classes for layout, such as a width; never to restyle the page. */
  className?: string;
  /** One sentence under the title, such as what the page is for. */
  description?: string;
  /** The text of the browser tab, such as "Settings · Mi Kairo"; the product composes it. */
  documentTitle?: string;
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
  focusTitle = false,
  hideTitle = false,
  title,
  wrapActions = false,
}: PageTemplateProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focusTitle) headingRef.current?.focus();
  }, [focusTitle]);

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {documentTitle && <title>{documentTitle}</title>}
      {/* A hidden title keeps the actions in sight: a focusable control never goes invisible. */}
      <div
        data-part="header"
        className={cn(
          'flex flex-wrap items-start gap-3',
          hideTitle && (actions ? 'justify-end' : 'sr-only'),
        )}
      >
        <div
          className={cn(
            'min-w-0',
            wrapActions ? 'flex-auto' : 'flex-1',
            hideTitle && !!actions && 'sr-only',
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
        {actions && (
          <div data-part="actions" className="flex flex-none flex-wrap items-center gap-2">
            {actions}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}
