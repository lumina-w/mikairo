import { useId, type ReactNode } from 'react';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type ListSectionHeadingLevel = 'h2' | 'h3';

export interface ListSectionProps {
  /** Content between the title and the rows, such as a Banner that says the rows are read only. */
  banner?: ReactNode;
  /** The rows: each a ListRow with `as="li"` and `divider`, so the group draws a line between two. */
  children: ReactNode;
  /** Extra classes for layout, such as a margin; never to restyle the section. */
  className?: string;
  /** One or two sentences under the rows, such as what the group changes. */
  footer?: string;
  /** The heading element of the title, by its place in the page; `h2` under the page's `h1`. */
  headingLevel?: ListSectionHeadingLevel;
  /** What the rows are about, such as "Profile" or "Preferences", in the product's language. */
  title: string;
}

/**
 * A titled group of list rows, such as each block of Settings: the title over a bordered box of
 * rows with a line between each two, and an optional sentence under it. The section is a named
 * region and its rows are a list, so assistive technology says the group and how many rows it has.
 */
export function ListSection({
  banner,
  children,
  className,
  footer,
  headingLevel = 'h2',
  title,
}: ListSectionProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={cn('flex flex-col gap-2', className)}>
      <Text as={headingLevel} id={headingId} variant="eyebrow" tone="muted" className="px-1">
        {title}
      </Text>
      {banner}
      <ul
        data-part="rows"
        className="m-0 list-none overflow-hidden rounded-card border border-border bg-surface p-0"
      >
        {children}
      </ul>
      {footer && (
        <Text as="p" variant="caption" tone="muted" className="px-1">
          {footer}
        </Text>
      )}
    </section>
  );
}
