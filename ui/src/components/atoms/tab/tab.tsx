import * as Tabs from '@radix-ui/react-tabs';
import {
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useId,
  useState,
} from 'react';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { cn } from '@/lib/cn';

/**
 * A disabled tab stays focusable (`aria-disabled`, never the native `disabled`) and never becomes
 * selected; its reason shows in a Tooltip on hover and on focus.
 */
export type TabDisabledProps =
  | {
      /** Keeps the tab focusable but unselectable; it then needs `disabledReason`. */
      disabled?: false;
      /** Why the tab is disabled, shown in a tooltip on hover and on focus. */
      disabledReason?: never;
    }
  | {
      /** Keeps the tab focusable but unselectable; it then needs `disabledReason`. */
      disabled: true;
      /** Why the tab is disabled, shown in a tooltip on hover and on focus. */
      disabledReason: string;
    };

export type TabProps = TabDisabledProps & {
  /** The visible text, passed by the product in its language, such as "Month". */
  children: ReactNode;
  /** The value the tabs report, and select this tab by, unique within its tab list. */
  value: string;
};

/**
 * One tab of a tab list: a Radix tabs trigger, so it only works inside a Radix tabs root and list.
 * The selected tab is raised with a border, a shadow and a semibold label, so the choice never
 * rests on colour alone; the list gives the arrow keys and the single tab stop.
 */
export function Tab({ children, disabled = false, disabledReason, value }: TabProps) {
  const tooltipId = useId();
  const [reasonOpen, setReasonOpen] = useState(false);
  // Radix selects a tab on mouse down, on Enter or Space and, with automatic activation, on focus;
  // a prevented event skips its handler. The arrow keys stay free, so the focus moves on, and a
  // focus Radix no longer sees opens the reason here instead.
  const blockPointer = (event: MouseEvent) => {
    if (disabled) event.preventDefault();
  };
  const blockKey = (event: KeyboardEvent) => {
    if (disabled && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
  };
  const blockFocus = (event: FocusEvent) => {
    if (!disabled) return;
    event.preventDefault();
    setReasonOpen(true);
  };
  const tab = (
    <Tabs.Trigger
      value={value}
      aria-disabled={disabled || undefined}
      aria-describedby={disabled ? tooltipId : undefined}
      onMouseDown={blockPointer}
      onKeyDown={blockKey}
      onFocus={blockFocus}
      className={cn(
        // Never narrower than its label, so a long word keeps its padding beside shorter tabs. The
        // hit area stays 44 px high around the shorter tab.
        "relative inline-flex min-w-max flex-1 items-center justify-center rounded-control border border-transparent px-3 text-style-control whitespace-nowrap text-fg-muted transition-control before:absolute before:inset-x-0 before:top-1/2 before:h-tap before:-translate-y-1/2 before:content-['']",
        'data-[state=active]:border-border-control data-[state=active]:bg-surface data-[state=active]:font-(weight:--mk-font-weight-semibold) data-[state=active]:text-fg data-[state=active]:shadow-sm',
        disabled
          ? 'cursor-not-allowed opacity-(--mk-opacity-disabled)'
          : 'cursor-pointer hover:text-fg',
      )}
    >
      {children}
    </Tabs.Trigger>
  );
  if (!disabled) return tab;
  return (
    <Tooltip
      content={disabledReason ?? ''}
      id={tooltipId}
      describeChild={false}
      open={reasonOpen}
      onOpenChange={setReasonOpen}
      className="flex min-w-max flex-1"
    >
      {tab}
    </Tooltip>
  );
}
