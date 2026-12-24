import { LoaderCircle } from 'lucide-react';
import { Icon } from '@/components/atoms/icon/icon';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { cn } from '@/lib/cn';

export type SpinnerSize = 'sm' | 'md';

export interface SpinnerProps {
  /** Extra classes for layout on the wrapping `span`, such as a margin; never to set the colour. */
  className?: string;
  /**
   * What is loading, kept visually hidden in a `role="status"` region when the spinner stands
   * alone. Leave it out inside a busy control: the spinner is then decorative.
   */
  label?: string;
  /**
   * The ring size: `sm` (`icon-sm`, 16 px) inside a control such as a loading Button, `md`
   * (`icon-md`, 20 px) for a loading area.
   */
  size?: SpinnerSize;
}

/** A turning circle in the current text colour; it stays still under reduced motion. */
export function Spinner({ className, label, size = 'md' }: SpinnerProps) {
  const glyph = <Icon icon={LoaderCircle} size={size} className="animate-sync" />;
  if (!label) return <span className={cn('inline-flex', className)}>{glyph}</span>;
  return (
    <span role="status" className={cn('inline-flex', className)}>
      {glyph}
      <VisuallyHidden>{label}</VisuallyHidden>
    </span>
  );
}
