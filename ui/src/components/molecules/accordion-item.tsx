import { ChevronDown } from 'lucide-react';
import { useId, type DetailsHTMLAttributes, type ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { Icon } from '../atoms/icon';

export interface AccordionItemProps extends Omit<
  DetailsHTMLAttributes<HTMLDetailsElement>,
  'title'
> {
  title: ReactNode;
  children: ReactNode;
}

export function AccordionItem({ title, children, className, ...props }: AccordionItemProps) {
  const id = useId();
  return (
    <details className={cn('mk-accordion-item', className)} {...props}>
      <summary aria-controls={`${id}-content`} className="mk-accordion-item__trigger" id={id}>
        <span>{title}</span>
        <Icon className="mk-accordion-item__icon" icon={ChevronDown} size="sm" />
      </summary>
      <div className="mk-accordion-item__content" id={`${id}-content`}>
        {children}
      </div>
    </details>
  );
}
