import type { MouseEvent } from 'react';
import { cn } from '@/lib/cn';

export interface SkipLinkProps {
  /**
   * The text of the link, passed by the product in its language, such as "Skip to content". It is
   * the link's accessible name.
   */
  children: string;
  /**
   * The id of the element the link skips to, without the `#`, such as `main` for the
   * `<main id="main" tabIndex={-1}>` of the shell. Give that element `tabIndex={-1}`, so the
   * focus moves into it and the next Tab goes on from there.
   */
  targetId: string;
  /**
   * Shows the link at rest too, in its place in the flow instead of over the corner of the page,
   * as in documentation previews. The shell leaves it off: the link then shows only while it has
   * the focus.
   */
  visible?: boolean;
}

const lookClasses =
  'inline-flex min-h-tap items-center rounded-control bg-action px-4 text-style-label font-(weight:--mk-font-weight-semibold) whitespace-nowrap text-on-action no-underline shadow-float transition-control hover:bg-action-hover';

/**
 * The first control of every page: a link to the main content that lets a keyboard user skip
 * the header and the navigation. It stays out of sight until it takes the focus, then shows over
 * the top corner of the page.
 */
export function SkipLink({ children, targetId, visible = false }: SkipLinkProps) {
  const skip = (event: MouseEvent<HTMLAnchorElement>) => {
    const target = event.currentTarget.ownerDocument.getElementById(targetId);
    if (!target) return;
    target.focus();
    // The address keeps no #id when the focus moved; a target that cannot take the focus falls
    // back to the browser's own jump to the anchor.
    if (target.ownerDocument.activeElement === target) event.preventDefault();
  };
  return (
    <a
      href={`#${targetId}`}
      onClick={skip}
      data-visible={visible || undefined}
      className={cn(
        lookClasses,
        !visible && 'fixed start-2 top-2 z-(--mk-z-index-tooltip) not-focus:sr-only',
      )}
    >
      {children}
    </a>
  );
}
