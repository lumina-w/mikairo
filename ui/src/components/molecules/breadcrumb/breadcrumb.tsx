import { ChevronRight } from 'lucide-react';
import { cloneElement, type ReactElement } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { Link } from '@/components/atoms/link/link';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

/** One step of the trail: a link with `href` or a router link, or plain text when neither is set. */
export type BreadcrumbItem =
  | {
      /** Marks the step as the page the person is on (`aria-current="page"`). */
      current?: boolean;
      /** The address the step opens. */
      href?: string;
      /** The words of the step, passed by the product in its language. */
      label: string;
      link?: never;
    }
  | {
      /** Marks the step as the page the person is on (`aria-current="page"`). */
      current?: boolean;
      href?: never;
      label: string;
      /** The router link the step renders as, such as a `Link` with its `to` and no content. */
      link: ReactElement;
    };

export interface BreadcrumbProps {
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /** The steps, from the widest to the narrowest, such as area, category and subcategory. */
  items: readonly BreadcrumbItem[];
  /** The name of the navigation landmark, such as "Branch of the habit". */
  label: string;
}

/**
 * Where a page sits: a navigation landmark with the trail of steps that lead to it, such as the
 * area, the category and the subcategory of a habit. Steps are muted links separated by a
 * chevron, and the last one is an action link; a step with no address is plain text, and the
 * current page is marked for assistive technology. The trail wraps on narrow screens rather than hiding steps.
 */
export function Breadcrumb({ className, items, label }: BreadcrumbProps) {
  if (items.length === 0) return null;
  return (
    <nav aria-label={label} className={className}>
      <ol className="m-0 flex list-none flex-wrap items-center gap-x-1 gap-y-0.5 p-0">
        {items.map((item, index) => {
          const tone = index === items.length - 1 ? 'action' : 'muted';
          const current = item.current ? ('page' as const) : undefined;
          return (
            <li key={`${index}-${item.label}`} className="inline-flex min-w-0 items-center gap-1">
              {index > 0 && (
                <Icon icon={ChevronRight} size="xs" tone="subtle" className="rtl:-scale-x-100" />
              )}
              {item.link ? (
                <Link asChild tone={tone} aria-current={current} className="text-style-body-sm">
                  {cloneElement(item.link, undefined, item.label)}
                </Link>
              ) : item.href ? (
                <Link
                  href={item.href}
                  tone={tone}
                  aria-current={current}
                  className="text-style-body-sm"
                >
                  {item.label}
                </Link>
              ) : (
                <Text
                  as="span"
                  variant="bodySm"
                  tone={item.current ? 'default' : 'muted'}
                  aria-current={item.current ? 'page' : undefined}
                  className={cn(item.current && 'font-(weight:--mk-font-weight-medium)')}
                >
                  {item.label}
                </Text>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
