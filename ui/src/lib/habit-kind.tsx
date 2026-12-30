import { Info, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Chip } from '@/components/atoms/chip/chip';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Popover } from '@/components/atoms/popover/popover';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

/** How a habit is measured and how often it is due, as its card and its row in a list show it. */
export interface HabitCardKind {
  /** How often the habit is due, such as "Daily" or "3 times a week". */
  frequency?: string;
  /** The Lucide icon of the kind, imported from `lucide-react` by the product; decorative. */
  icon?: LucideIcon;
  /** Explains when the day is met: an info button beside the chip opens it in a Popover. */
  info?: {
    /** The explanation, such as a ListSection with what each amount means. */
    content: ReactNode;
    /** Names the button and its panel, such as "How Drink water is measured". */
    label: string;
  };
  /** How the habit is measured, such as "Yes or no", "Amount" or "Time". */
  label: string;
}

/** The line with the kind of a habit: its chip, the button that explains it and its frequency. */
export function HabitKindLine({
  as: Element = 'div',
  className,
  kind: { frequency, icon, info, label },
}: {
  as?: 'div' | 'span';
  className?: string;
  kind: HabitCardKind;
}) {
  return (
    <Element data-part="kind" className={cn('flex flex-wrap items-center gap-x-2', className)}>
      <Chip kind="static" icon={icon}>
        {label}
      </Chip>
      {info && (
        <Popover
          label={info.label}
          className="w-80"
          trigger={
            <IconButton
              type="button"
              icon={Info}
              aria-label={info.label}
              // The target keeps its size without making the line taller.
              className="-mx-2 -my-3"
            />
          }
        >
          {info.content}
        </Popover>
      )}
      {frequency && (
        <Text as="span" variant="caption" tone="muted">
          {frequency}
        </Text>
      )}
    </Element>
  );
}
