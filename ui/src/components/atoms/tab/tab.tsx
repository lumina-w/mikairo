import * as Tabs from '@radix-ui/react-tabs';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface TabProps {
  /** The visible text, passed by the product in its language, such as "Month". */
  children: ReactNode;
  /** Keeps the tab out of reach, such as a period with nothing in it yet; the arrow keys skip it. */
  disabled?: boolean;
  /** The value the tabs report, and select this tab by, unique within its tab list. */
  value: string;
}

/**
 * One tab of a tab list: a Radix tabs trigger, so it only works inside a Radix tabs root and list.
 * The selected tab is raised with a border, a shadow and a semibold label, so the choice never
 * rests on colour alone; the list gives the arrow keys and the single tab stop.
 */
export function Tab({ children, disabled = false, value }: TabProps) {
  return (
    <Tabs.Trigger
      value={value}
      disabled={disabled}
      className={cn(
        // The hit area stays 44 px high around the shorter tab.
        "relative inline-flex min-w-tap flex-1 cursor-pointer items-center justify-center rounded-control border border-transparent px-3 text-style-control whitespace-nowrap text-fg-muted transition-control before:absolute before:inset-x-0 before:top-1/2 before:h-tap before:-translate-y-1/2 before:content-['']",
        'hover:text-fg data-[state=active]:border-border-control data-[state=active]:bg-surface data-[state=active]:font-(weight:--mk-font-weight-semibold) data-[state=active]:text-fg data-[state=active]:shadow-sm',
        'disabled:cursor-not-allowed disabled:opacity-(--mk-opacity-disabled) disabled:hover:text-fg-muted',
      )}
    >
      {children}
    </Tabs.Trigger>
  );
}
