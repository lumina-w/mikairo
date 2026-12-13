import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

/** Centered illustration, title, body and one primary action (Feedback: EmptyState). */
export function EmptyState({
  illustration,
  title,
  body,
  action,
  secondaryAction,
  headingLevel = 2,
  compact = false,
  className,
}: {
  illustration?: ReactNode;
  title: string;
  body?: ReactNode;
  action?: ReactNode;
  secondaryAction?: ReactNode;
  headingLevel?: 2 | 3;
  compact?: boolean;
  className?: string;
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 px-4 text-center',
        compact ? 'py-6' : 'py-10',
        className,
      )}
    >
      {illustration ? (
        <div className="mb-1 [&>svg]:size-24 md:[&>svg]:size-30">{illustration}</div>
      ) : null}
      <Heading className="font-display text-lg font-bold text-ink">{title}</Heading>
      {body ? <p className="max-w-75 text-sm text-ink-2">{body}</p> : null}
      {action || secondaryAction ? (
        <div className="mt-2 flex flex-col items-center gap-2">
          {action}
          {secondaryAction}
        </div>
      ) : null}
    </div>
  );
}
