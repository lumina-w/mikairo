import * as RadixTabs from '@radix-ui/react-tabs';
import { Check, CircleAlert } from 'lucide-react';
import { createContext, type ReactNode, useContext, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/components/atoms/icon/icon';
import { Tab } from '@/components/atoms/tab/tab';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { cn } from '@/lib/cn';
import { enter } from '@/lib/soft-changes';

export type TabsSize = 'sm' | 'md';

export type TabsItem = TabsItemDisabled & {
  /** Marks a panel that holds an error, such as a form field to fix: an icon and `invalidLabel`. */
  invalid?: boolean;
  /** The visible text of the tab, one or two words in the product's language. */
  label: string;
  /**
   * Marks a panel that already holds an answer, such as a chosen option: a check and this text,
   * read after the label, such as "1 chosen". An `invalid` tab shows its error mark instead.
   */
  mark?: string;
  /** The content shown while the tab is selected. */
  panel: ReactNode;
  /** The value the tabs report and select the tab by, unique among the items. */
  value: string;
};

/** A disabled tab, such as a part with nothing to show yet, says why in a tooltip. */
export type TabsItemDisabled =
  { disabled?: false; disabledReason?: never } | { disabled: true; disabledReason: string };

export interface TabsProps {
  /** Says what the tabs switch, such as "Parts of the goal"; names the tab list. */
  'aria-label': string;
  /** Extra classes for layout, such as width or margin; never to restyle the component. */
  className?: string;
  /** The tab selected first when the tabs are uncontrolled. */
  defaultValue?: string;
  /**
   * @deprecated The tab list sets its own width now (it fills a dialog or a narrow container and fits
   * its tabs in a wide one), so this prop is ignored; it goes once the product stops passing it.
   */
  fullWidth?: boolean;
  /** Read after the label of an invalid tab, such as "has errors"; translated by the product. */
  invalidLabel: string;
  /** Two to four tabs, each with its panel. */
  items: TabsItem[];
  /**
   * In a dialog whose content shows in parts, keeps the tab list in every part, so the person
   * changes tab from any of them; each tab then starts on its first part.
   */
  keepInParts?: boolean;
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

/** The place beside the tab list, for the panel that shows; null in the others. */
const ActionsSlot = createContext<HTMLElement | null>(null);

export interface TabsActionsProps {
  /** What follows the tab list, such as the PeriodNavigator of the panel. */
  children?: ReactNode;
  /** What goes at the far end of the row, such as the button of the filters. */
  end?: ReactNode;
}

/**
 * The controls of a panel, drawn in the row of its tab list: used inside a panel, it shows only
 * while that panel does. Below 768 px of the Tabs they take the line under the list.
 */
export function TabsActions({ children, end }: TabsActionsProps) {
  const slot = useContext(ActionsSlot);
  if (!slot) return null;
  return createPortal(
    <>
      {children && <div className="min-w-0 grow">{children}</div>}
      {end && <div className="ms-auto flex-none">{end}</div>}
    </>,
    slot,
  );
}

/**
 * A named tab list with a panel for each tab, built on the Radix tabs and the Tab atom: one tab
 * stop, the arrow keys move the selection and its panel shows at once. Every panel stays mounted
 * and only the selected one is shown, so an edit form split across tabs keeps its values and its
 * validation. A tab whose panel holds an error shows an alert icon and says so in text; one whose
 * panel holds an answer shows a check the same way. The panel slides in from the side of its tab.
 */
export function Tabs({
  'aria-label': ariaLabel,
  className,
  defaultValue,
  invalidLabel,
  items,
  keepInParts = false,
  onValueChange,
  size = 'md',
  value,
}: TabsProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [own, setOwn] = useState(defaultValue ?? items[0]?.value);
  const selected = value ?? own;
  const position = items.findIndex((item) => item.value === selected);
  const shown = useRef(position);
  const [slot, setSlot] = useState<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const before = shown.current;
    if (before === position) return;
    shown.current = position;
    enter(
      rootRef.current?.querySelector<HTMLElement>(':scope > [role=tabpanel][data-state=active]') ??
        null,
      position > before ? 1 : -1,
    );
  }, [position]);

  return (
    <RadixTabs.Root
      className={cn('@container flex flex-col gap-4', className)}
      ref={rootRef}
      value={selected}
      onValueChange={(next) => {
        setOwn(next);
        onValueChange?.(next);
      }}
    >
      {/* Tabs that do not fit slide sideways here, so they never widen the page. The padding keeps
          the focus outline and the 44 px hit area of a tab from being cut. */}
      <div
        data-every-part={keepInParts ? selected : undefined}
        className="flex min-w-0 flex-col gap-3 @tablet:has-[>[data-part=actions]:not(:empty)]:flex-row @tablet:gap-4"
      >
      <div className="-m-1 flex-none overflow-x-auto p-1 [scrollbar-width:none]">
        <RadixTabs.List
          aria-label={ariaLabel}
          className={cn(
            // Fills a narrow column and any dialog; elsewhere, from 480 px of its own width, it fits its
            // tabs, so they never stretch; each tab is then at least 96 px wide.
            'flex w-full min-w-max rounded-control bg-surface-sunken p-1 not-in-[[role=dialog]]:@regular:w-fit',
            sizeClasses[size],
          )}
        >
          {items.map((item) => (
            <Tab
              key={item.value}
              value={item.value}
              {...(item.disabled
                ? { disabled: true, disabledReason: item.disabledReason }
                : { disabled: false })}
            >
              <span className="inline-flex min-w-5 items-center justify-center gap-1.5 @regular:min-w-18">
                {item.label}
                {item.invalid && (
                  <>
                    <Icon icon={CircleAlert} size="sm" tone="danger" />
                    <VisuallyHidden>{`, ${invalidLabel}`}</VisuallyHidden>
                  </>
                )}
                {item.mark && !item.invalid && (
                  <>
                    <Icon icon={Check} size="sm" tone="success" />
                    <VisuallyHidden>{`, ${item.mark}`}</VisuallyHidden>
                  </>
                )}
              </span>
            </Tab>
          ))}
        </RadixTabs.List>
      </div>
      <div
        ref={setSlot}
        data-part="actions"
        className="flex min-w-0 grow items-start gap-2 empty:hidden"
      />
      </div>
      {items.map((item) => (
        <RadixTabs.Content
          key={item.value}
          value={item.value}
          forceMount
          className="data-[state=inactive]:hidden"
        >
          <ActionsSlot value={item.value === selected ? slot : null}>{item.panel}</ActionsSlot>
        </RadixTabs.Content>
      ))}
    </RadixTabs.Root>
  );
}
