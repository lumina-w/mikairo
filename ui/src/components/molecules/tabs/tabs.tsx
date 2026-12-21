import * as RadixTabs from '@radix-ui/react-tabs';
import { CircleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { Tab } from '@/components/atoms/tab/tab';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { cn } from '@/lib/cn';

export type TabsSize = 'sm' | 'md';

export interface TabsItem {
  /** Keeps the tab out of reach, such as a part with nothing to show yet. */
  disabled?: boolean;
  /** Marks a panel that holds an error, such as a form field to fix: an icon and `invalidLabel`. */
  invalid?: boolean;
  /** The visible text of the tab, one or two words in the product's language. */
  label: string;
  /** The content shown while the tab is selected. */
  panel: ReactNode;
  /** The value the tabs report and select the tab by, unique among the items. */
  value: string;
}

export interface TabsProps {
  /** Says what the tabs switch, such as "Sign-up steps"; names the tab list. */
  'aria-label': string;
  /** Extra classes for layout, such as width or margin; never to restyle the component. */
  className?: string;
  /** The tab selected first when the tabs are uncontrolled. */
  defaultValue?: string;
  /** Stretches the tab list and shares its width equally between the tabs. */
  fullWidth?: boolean;
  /** Read after the label of an invalid tab, such as "has errors"; translated by the product. */
  invalidLabel: string;
  /** Two to four tabs, each with its panel. */
  items: TabsItem[];
  /** Called with the value of the tab the person selects. */
  onValueChange?: (value: string) => void;
  /** The height of the tab list: `control-sm` (36 px) or `control-md` (44 px). */
  size?: TabsSize;
  /** The selected tab when the tabs are controlled. */
  value?: string;
}

const sizeClasses: Record<TabsSize, string> = {
  sm: 'h-control-sm',
  md: 'h-control-md',
};

/**
 * A named tab list with a panel for each tab, built on the Radix tabs and the Tab atom: one tab
 * stop, the arrow keys move the selection and its panel shows at once. Every panel stays mounted
 * and only the selected one is shown, so a form split across tabs keeps its values and its
 * validation. A tab whose panel holds an error shows an alert icon and says so in text.
 */
export function Tabs({
  'aria-label': ariaLabel,
  className,
  defaultValue,
  fullWidth = false,
  invalidLabel,
  items,
  onValueChange,
  size = 'md',
  value,
}: TabsProps) {
  return (
    <RadixTabs.Root
      className={cn('flex flex-col gap-4', className)}
      value={value}
      defaultValue={value === undefined ? (defaultValue ?? items[0]?.value) : undefined}
      onValueChange={onValueChange}
    >
      <RadixTabs.List
        aria-label={ariaLabel}
        className={cn(
          'inline-flex rounded-control bg-surface-sunken p-1',
          sizeClasses[size],
          fullWidth ? 'flex w-full' : 'w-fit',
        )}
      >
        {items.map((item) => (
          <Tab key={item.value} value={item.value} disabled={item.disabled}>
            <span className="inline-flex items-center gap-1.5">
              {item.label}
              {item.invalid && (
                <>
                  <Icon icon={CircleAlert} size="sm" tone="danger" />
                  <VisuallyHidden>{`, ${invalidLabel}`}</VisuallyHidden>
                </>
              )}
            </span>
          </Tab>
        ))}
      </RadixTabs.List>
      {items.map((item) => (
        <RadixTabs.Content
          key={item.value}
          value={item.value}
          forceMount
          className="data-[state=inactive]:hidden"
        >
          {item.panel}
        </RadixTabs.Content>
      ))}
    </RadixTabs.Root>
  );
}
