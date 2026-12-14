import { cloneElement, useId, useState, type ReactElement } from 'react';
import { cn } from '@/shared/lib/cn';

/** Shows a small label above its control on hover or keyboard focus. */
export function Tooltip({
  content,
  children,
  className,
}: {
  content: string;
  children: ReactElement<{ 'aria-describedby'?: string }>;
  className?: string;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <span
      className={cn('relative inline-flex', className)}
      onPointerEnter={() => setVisible(true)}
      onPointerLeave={() => setVisible(false)}
      onFocusCapture={() => setVisible(true)}
      onBlurCapture={() => setVisible(false)}
    >
      {cloneElement(children, { 'aria-describedby': id })}
      <span
        id={id}
        role="tooltip"
        className={cn(
          'pointer-events-none absolute top-full left-1/2 z-50 mt-2 w-max max-w-56 -translate-x-1/2 rounded-control bg-ink px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-bg shadow-md transition duration-micro ease-kairo',
          visible ? 'visible translate-y-0 opacity-100' : 'invisible translate-y-1 opacity-0',
        )}
      >
        {content}
      </span>
    </span>
  );
}
