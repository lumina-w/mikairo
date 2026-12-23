import type { LucideIcon } from 'lucide-react';
import { cloneElement, type KeyboardEvent, type ReactElement, useId, useState } from 'react';
import { Divider } from '@/components/atoms/divider/divider';
import { Icon } from '@/components/atoms/icon/icon';
import { Popover, type PopoverAlign, type PopoverSide } from '@/components/atoms/popover/popover';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { cn } from '@/lib/cn';

export type MenuItemTone = 'default' | 'danger';

/**
 * A disabled item stays in the menu and keeps the focus, so its reason can be read: it ignores
 * Enter, Space and clicks, and says why in a tooltip while it has the focus or the pointer.
 */
export type MenuItemDisabledProps =
  | {
      /** Keeps the item in the menu but inactive; it then needs `disabledReason`. */
      disabled?: false;
      /** Why the item cannot run now, such as being offline, shown in a tooltip and read with it. */
      disabledReason?: never;
    }
  | {
      /** Keeps the item in the menu but inactive; it then needs `disabledReason`. */
      disabled: true;
      /** Why the item cannot run now, such as being offline, shown in a tooltip and read with it. */
      disabledReason: string;
    };

/** One action of the menu. */
export type MenuItem = MenuItemDisabledProps & {
  /** A Lucide icon before the label, imported from `lucide-react` by the product; decorative. */
  icon?: LucideIcon;
  /** The text shown and read, a verb in the product's language, such as "Rename". */
  label: string;
  /** Runs when the person chooses the item, after the menu closes. */
  onSelect: () => void;
  /**
   * `danger` marks an action that deletes or cannot be undone, in the danger colour; a divider
   * sets it apart from the items before it.
   */
  tone?: MenuItemTone;
  /** A key unique among the items, such as `rename`. */
  value: string;
};

/** The props the menu gives its trigger, besides the click handler of the popover. */
interface MenuTriggerProps {
  'aria-controls'?: string;
  'aria-disabled'?: boolean | 'true' | 'false';
  'aria-haspopup'?: 'menu';
  onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void;
}

export interface MenuProps {
  /** Where the menu lines up with its trigger: its `start` edge, its `center` or its `end` edge. */
  align?: PopoverAlign;
  /**
   * Flips the menu to the other side when the viewport has no room. Turn it off to keep the side
   * fixed, as in documentation previews, where the card clips what flips out of it.
   */
  avoidCollisions?: boolean;
  /** Opens the menu from the first render when the state is not owned with `open`. */
  defaultOpen?: boolean;
  /** The actions, in order; `danger` ones go last. */
  items: MenuItem[];
  /**
   * Names the menu for assistive technology, with the object in it, such as "Actions for Buy
   * running shoes".
   */
  label: string;
  /** Runs when the menu opens or closes; pair it with `open` to own the state. */
  onOpenChange?: (open: boolean) => void;
  /** Whether the menu is open, when the product owns the state. */
  open?: boolean;
  /** Where the menu sits, 4 px from its trigger: below it (`bottom`) or above it (`top`). */
  side?: PopoverSide;
  /**
   * The button that opens the menu, usually an IconButton with the `Ellipsis` icon named after the
   * object. It receives `aria-haspopup="menu"`, `aria-expanded`, `aria-controls` and the arrow keys.
   */
  trigger: ReactElement<MenuTriggerProps>;
}

interface MenuRowProps {
  item: MenuItem;
  onChoose: (item: MenuItem) => void;
}

/** One `menuitem`: a button out of the tab order, focused by the menu's keys. */
function MenuRow({ item, onChoose }: MenuRowProps) {
  const labelId = useId();
  const reasonId = useId();
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const danger = item.tone === 'danger';
  const reason = item.disabled ? item.disabledReason : undefined;
  const text = (
    <span id={labelId} className="min-w-0 flex-1 truncate">
      {item.label}
    </span>
  );
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      aria-labelledby={labelId}
      aria-describedby={reason ? reasonId : undefined}
      aria-disabled={item.disabled || undefined}
      data-tone={danger ? 'danger' : 'default'}
      className={cn(
        'flex min-h-control-md w-full items-center gap-3 rounded-control px-3 py-2 text-left text-style-body transition-control',
        item.disabled
          ? 'cursor-not-allowed text-fg-subtle'
          : danger
            ? 'cursor-pointer text-danger-text hover:bg-danger-subtle focus:bg-danger-subtle'
            : 'cursor-pointer text-fg hover:bg-surface-sunken focus:bg-surface-sunken',
        item.disabled && 'focus:bg-surface-sunken',
      )}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onClick={() => {
        if (!item.disabled) onChoose(item);
      }}
    >
      {item.icon && (
        <Icon
          icon={item.icon}
          size="md"
          tone={item.disabled ? 'subtle' : danger ? 'danger' : 'muted'}
          className={cn(item.disabled && 'opacity-(--mk-opacity-disabled)')}
        />
      )}
      {reason ? (
        <Tooltip
          content={reason}
          id={reasonId}
          describeChild={false}
          open={focused || hovered}
          onOpenChange={setHovered}
          side="top"
          className="flex min-w-0 flex-1"
        >
          {text}
        </Tooltip>
      ) : (
        text
      )}
    </button>
  );
}

const fold = (text: string) => text.toLocaleLowerCase();

/**
 * A menu button: a trigger that opens a list of actions in a Popover, following the ARIA menu
 * button pattern. Opening it moves the focus to the first item (to the last with the up arrow);
 * the arrow keys, Home, End and the first letter of a label move between the items, Enter or
 * Space runs one, and Escape or Tab closes the menu and returns the focus to the trigger.
 */
export function Menu({
  align = 'end',
  avoidCollisions = true,
  defaultOpen = false,
  items,
  label,
  onOpenChange,
  open,
  side = 'bottom',
  trigger,
}: MenuProps) {
  const baseId = useId();
  const menuId = `${baseId}-menu`;
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const shown = open ?? ownOpen;
  // Where the focus lands once the menu opens; opened on mount, it leaves the focus alone.
  const [landing, setLanding] = useState<'first' | 'last' | undefined>(undefined);

  const setOpen = (next: boolean) => {
    if (open === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };

  // Read by id at the time of a key or of the opening, never during render.
  const rows = () =>
    Array.from(
      document.getElementById(menuId)?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [],
    );

  const focusAt = (index: number) => {
    const list = rows();
    if (list.length === 0) return;
    // Radix places the panel after its first frame; a plain focus() then scrolls the page to the
    // panel's provisional spot, the top of the page.
    list[(index + list.length) % list.length]?.focus({ preventScroll: true });
  };

  const choose = (item: MenuItem) => {
    setOpen(false);
    item.onSelect();
  };

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    trigger.props.onKeyDown?.(event);
    if (event.defaultPrevented) return;
    if (event.currentTarget.getAttribute('aria-disabled') === 'true') return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const target = event.key === 'ArrowDown' ? 'first' : 'last';
      if (shown) focusAt(target === 'first' ? 0 : -1);
      else {
        setLanding(target);
        setOpen(true);
      }
    }
  };

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const list = rows();
    const position = list.indexOf(document.activeElement as HTMLElement);
    const { key } = event;
    if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End') {
      event.preventDefault();
      const targets: Record<string, number> = {
        ArrowDown: position + 1,
        ArrowUp: position < 0 ? -1 : position - 1,
        Home: 0,
        End: -1,
      };
      focusAt(targets[key] ?? 0);
      return;
    }
    if (key === 'Tab') {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (key.length === 1 && key !== ' ') {
      const letter = fold(key);
      const rotated = [...list.slice(position + 1), ...list.slice(0, position + 1)];
      const match = rotated.find((row) => fold(row.textContent ?? '').startsWith(letter));
      match?.focus({ preventScroll: true });
    }
  };

  const triggerProps: MenuTriggerProps = {
    'aria-haspopup': 'menu',
    'aria-controls': shown ? menuId : undefined,
    onKeyDown: onTriggerKeyDown,
  };

  return (
    <Popover
      label={label}
      align={align}
      side={side}
      avoidCollisions={avoidCollisions}
      open={shown}
      onOpenChange={(next) => {
        if (next && landing === undefined) setLanding('first');
        setOpen(next);
      }}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        setLanding(undefined);
        if (landing) focusAt(landing === 'first' ? 0 : -1);
      }}
      className="min-w-48 p-1"
      trigger={cloneElement(trigger, triggerProps)}
    >
      <div
        id={menuId}
        role="menu"
        tabIndex={-1}
        aria-label={label}
        aria-orientation="vertical"
        className="flex flex-col"
        onKeyDown={onMenuKeyDown}
      >
        {items.map((item, index) => {
          const previous = items[index - 1];
          const divided = item.tone === 'danger' && previous && previous.tone !== 'danger';
          return (
            <MenuGroupRow key={item.value} divided={Boolean(divided)}>
              <MenuRow item={item} onChoose={choose} />
            </MenuGroupRow>
          );
        })}
      </div>
    </Popover>
  );
}

/** Puts the decorative divider before the first `danger` item that follows other items. */
function MenuGroupRow({ children, divided }: { children: ReactElement; divided: boolean }) {
  if (!divided) return children;
  return (
    <>
      <Divider className="my-1" />
      {children}
    </>
  );
}
