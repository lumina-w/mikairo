import type { ComponentProps, ReactNode } from 'react';
import {
  Illustration,
  type IllustrationName,
  type IllustrationSize,
} from '@/components/atoms/illustration/illustration';
import { Text, type TextVariant } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type EmptyStateHeadingLevel = 2 | 3;
export type EmptyStateSize = 'card' | 'page';

export interface EmptyStateProps extends Omit<ComponentProps<'div'>, 'children' | 'ref' | 'title'> {
  /**
   * The one primary action with visible text, such as a primary Button "Create a habit", or a
   * Link to the screen that fills this place.
   */
  action: ReactNode;
  /** The body: why the place is empty and what the action does, in one or two sentences. */
  children: string;
  /** The level of the title's heading, from the outline of the page; `2` by default. */
  headingLevel?: EmptyStateHeadingLevel;
  /** The drawing above the title, a file of `src/assets/illustrations`; decorative. */
  illustration: IllustrationName;
  /** An optional second way out with less emphasis, such as a ghost Button "Not now". */
  secondaryAction?: ReactNode;
  /** `page` fills a screen or a section; `card` fits inside a card. `page` by default. */
  size?: EmptyStateSize;
  /** What is empty, in a few words, passed by the product in its language. */
  title: string;
}

const sizes: Record<
  EmptyStateSize,
  {
    actions: string;
    body: string;
    bodyVariant: TextVariant;
    illustration: IllustrationSize;
    root: string;
    title: string;
    titleVariant: TextVariant;
  }
> = {
  card: {
    actions: 'mt-1',
    body: 'max-w-(--mk-size-empty-state-body-sm)',
    bodyVariant: 'caption',
    illustration: 'sm',
    root: 'gap-inline px-4 py-6',
    title: 'font-(weight:--mk-font-weight-semibold)',
    titleVariant: 'body',
  },
  page: {
    actions: 'mt-2',
    body: 'max-w-(--mk-size-empty-state-body)',
    bodyVariant: 'bodySm',
    illustration: 'lg',
    root: 'gap-stack px-4 py-10',
    title: '',
    titleVariant: 'heading3',
  },
};

/**
 * What a list, a screen or a card shows when it has nothing yet: a centred column with a drawing,
 * a heading, a short body, one primary action and, when needed, a second one with less emphasis.
 */
export function EmptyState({
  action,
  children,
  className,
  headingLevel = 2,
  illustration,
  secondaryAction,
  size = 'page',
  title,
  ...props
}: EmptyStateProps) {
  const look = sizes[size];
  return (
    <div
      data-size={size}
      className={cn('flex w-full flex-col items-center text-center', look.root, className)}
      {...props}
    >
      <Illustration name={illustration} size={look.illustration} />
      <Text
        as={headingLevel === 2 ? 'h2' : 'h3'}
        variant={look.titleVariant}
        className={cn('font-display', look.title)}
      >
        {title}
      </Text>
      <Text as="p" variant={look.bodyVariant} tone="muted" className={cn('text-pretty', look.body)}>
        {children}
      </Text>
      <div className={cn('flex flex-col items-center gap-inline', look.actions)}>
        {action}
        {secondaryAction}
      </div>
    </div>
  );
}
