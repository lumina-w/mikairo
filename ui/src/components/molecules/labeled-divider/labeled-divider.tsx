import { Divider } from '@/components/atoms/divider/divider';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export interface LabeledDividerProps {
  /** Extra classes for the row, for layout such as a margin or a width; never to restyle it. */
  className?: string;
  /** The word between the lines, such as "or", passed by the product in its language. */
  label: string;
}

/** Two decorative lines with a word centred between them; only the word is read. */
export function LabeledDivider({ className, label }: LabeledDividerProps) {
  return (
    <div className={cn('flex w-full items-center gap-3', className)}>
      <Divider className="w-auto flex-1" />
      <Text as="span" variant="caption" tone="muted" className="shrink-0">
        {label}
      </Text>
      <Divider className="w-auto flex-1" />
    </div>
  );
}
