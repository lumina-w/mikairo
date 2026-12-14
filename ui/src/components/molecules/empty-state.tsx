import { Inbox, type LucideIcon } from 'lucide-react';
import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { Center } from '../atoms/layout';
import { Icon } from '../atoms/icon';

export interface EmptyStateProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title: ReactNode;
  description?: ReactNode;
  icon?: LucideIcon;
  action?: ReactNode;
  secondaryAction?: ReactNode;
  compact?: boolean;
  headingLevel?: 2 | 3;
}

export function EmptyState({
  title,
  description,
  icon = Inbox,
  action,
  secondaryAction,
  compact = false,
  headingLevel = 2,
  className,
  ...props
}: EmptyStateProps) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <Center
      className={cn('mk-empty-state', compact && 'mk-empty-state--compact', className)}
      {...props}
    >
      <span className="mk-empty-state__icon">
        <Icon icon={icon} size="lg" />
      </span>
      <Heading className="mk-empty-state__title">{title}</Heading>
      {description ? <p className="mk-empty-state__description">{description}</p> : null}
      {action || secondaryAction ? (
        <div className="mk-empty-state__actions">
          {action}
          {secondaryAction ?? null}
        </div>
      ) : null}
    </Center>
  );
}
