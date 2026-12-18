import { LoaderCircle } from 'lucide-react';
import { Icon } from '@/components/atoms/icon/icon';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { cn } from '@/lib/cn';

export type SpinnerSize = 'sm' | 'md';

export interface SpinnerProps {
  className?: string;
  /** Announced as a status when the spinner stands alone; inside a busy control leave it out. */
  label?: string;
  /** Small inside a control such as a loading button, medium for a loading area. */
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
