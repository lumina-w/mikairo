import { cloneElement, useId, type ReactElement } from 'react';
import { cn } from '../../lib/cn';

export interface TooltipProps {
  content: string;
  children: ReactElement<{ 'aria-describedby'?: string }>;
  className?: string;
}

export function Tooltip({ content, children, className }: TooltipProps) {
  const id = useId();
  const describedBy = [children.props['aria-describedby'], id].filter(Boolean).join(' ');
  return (
    <span className={cn('mk-tooltip', className)}>
      {cloneElement(children, { 'aria-describedby': describedBy })}
      <span className="mk-tooltip__content" id={id} role="tooltip">
        {content}
      </span>
    </span>
  );
}
