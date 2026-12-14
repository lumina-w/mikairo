import type { HTMLAttributes, ReactNode } from 'react';
import { useId } from 'react';
import { cn } from '../../lib/cn';
import { Card } from '../atoms/surfaces';

export interface ListGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
}

export function ListGroup({ title, description, className, children, ...props }: ListGroupProps) {
  const id = useId();
  return (
    <Card
      aria-labelledby={title ? `${id}-title` : undefined}
      className={cn('mk-list-group', className)}
      role="group"
      {...props}
    >
      {title || description ? (
        <div className="mk-list-group__heading">
          {title ? (
            <h2 className="mk-list-group__title" id={`${id}-title`}>
              {title}
            </h2>
          ) : null}
          {description ? <p className="mk-list-group__description">{description}</p> : null}
        </div>
      ) : null}
      <div className="mk-list-group__items">{children}</div>
    </Card>
  );
}
