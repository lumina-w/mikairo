import { ChevronRight } from 'lucide-react';
import { cloneElement, Fragment, type ReactElement } from 'react';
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

interface BreadcrumbBaseProps {
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
}

/** Where a page sits: a navigation landmark. */
export interface BreadcrumbTrailProps extends BreadcrumbBaseProps {
  headingLevel?: never;
  /** The steps, from the widest to the narrowest, such as area, category and subcategory. */
  items: readonly BreadcrumbItem[];
  /** The name of the navigation landmark, such as "Branch of the habit". */
  label: string;
}

/** What a group of a list holds: a heading of plain steps, with no landmark and no links. */
export interface BreadcrumbHeadingProps extends BreadcrumbBaseProps {
  /** Makes the trail the heading of a group, at this level, such as the habits of a category. */
  headingLevel: 2 | 3 | 4;
  /** The id of the heading, for the list it names. */
  id?: string;
  /** The steps as plain text, from the widest to the narrowest, such as area and category. */
  items: readonly { label: string }[];
  label?: never;
}

export type BreadcrumbProps = BreadcrumbHeadingProps | BreadcrumbTrailProps;

function BreadcrumbHeading({ className, headingLevel, id, items }: BreadcrumbHeadingProps) {
  return (
    <Text
      as={`h${headingLevel}` as const}
      id={id}
      variant="bodySm"
      tone="muted"
      className={cn('flex flex-wrap items-center gap-x-1 gap-y-0.5', className)}
    >
      {items.map((item, index) => {
        const last = index === items.length - 1;
        return (
          <Fragment key={`${index}-${item.label}`}>
            {/* Keeps the steps apart in the heading's name; the flex row does not show it. */}
            {index > 0 && ' '}
            <span className="inline-flex min-w-0 items-center gap-1">
              {index > 0 && (
                <Icon icon={ChevronRight} size="xs" tone="subtle" className="rtl:-scale-x-100" />
              )}
              <span className={cn(last && 'font-(weight:--mk-font-weight-medium) text-fg')}>
                {item.label}
                {!last && <span className="sr-only">,</span>}
              </span>
            </span>
          </Fragment>
        );
      })}
    </Text>
  );
}

/**
 * Where a page sits: a navigation landmark with the trail of steps that lead to it, such as the
 * area, the category and the subcategory of a habit. Steps are muted links separated by a
 * chevron, and the last one is an action link; a step with no address is plain text, and the
 * current page is marked for assistive technology. The trail wraps on narrow screens rather than hiding steps.
 * With `headingLevel` the trail is instead the heading of a group of a list, in plain text.
 */
export function Breadcrumb(props: BreadcrumbProps) {
  if (props.items.length === 0) return null;
  if (props.headingLevel) return <BreadcrumbHeading {...props} />;
  const { className, items, label } = props;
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
