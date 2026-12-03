import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { Card } from '../atoms/surfaces';

export interface StepItem {
  title: ReactNode;
  description?: ReactNode;
}

export interface StepListProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  steps: readonly StepItem[];
  title?: ReactNode;
}

export function StepList({ steps, title, className, ...props }: StepListProps) {
  return (
    <Card
      aria-label={typeof title === 'string' ? title : undefined}
      className={cn('mk-step-list', className)}
      role="group"
      {...props}
    >
      {title ? <h2 className="mk-step-list__heading">{title}</h2> : null}
      <ol className="mk-step-list__items">
        {steps.map((step, index) => (
          <li className="mk-step-list__item" key={index}>
            <span aria-hidden="true" className="mk-step-list__number">
              {index + 1}
            </span>
            <span className="mk-step-list__body">
              <span className="mk-step-list__title">{step.title}</span>
              {step.description ? (
                <span className="mk-step-list__description">{step.description}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
