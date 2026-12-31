import { Info } from 'lucide-react';
import type { ReactElement, ReactNode } from 'react';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Popover } from '@/components/atoms/popover/popover';

/** An explanation an info button opens in a Popover, both named by `label`. */
export interface InfoPopoverProps {
  /** The explanation, such as how each share is worked out. */
  content: ReactNode;
  /** Names the button and its panel, such as "How the week is worked out". */
  label: string;
}

/**
 * The info button in the corner of a card, with its explanation in a Popover. Another `trigger`,
 * one button that carries its own name, takes the place of the info button.
 */
export function InfoPopover({
  content,
  label,
  trigger = <IconButton type="button" icon={Info} aria-label={label} />,
}: InfoPopoverProps & { trigger?: ReactElement }) {
  return (
    <Popover label={label} className="w-96" trigger={trigger}>
      {content}
    </Popover>
  );
}
