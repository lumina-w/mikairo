import { TableOfContents } from 'lucide-react';
import { useRef, useState } from 'react';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Popover } from '@/components/atoms/popover/popover';
import { cn } from '@/lib/cn';

/** A place of the page the menu leads to. */
export interface SectionMenuEntry {
  /** A key unique in the whole menu, groups included. */
  key: string;
  /** The name of the place, the same as its title on the page. */
  label: string;
  /** How far it is, the same figure as on the page, such as "2 of 7". */
  progress?: string;
}

/** A section of the page, with its groups under it when it has them. */
export interface SectionMenuItem extends SectionMenuEntry {
  /** The groups inside the section, in the order of the page. */
  items?: readonly SectionMenuEntry[];
}

export interface SectionMenuProps {
  /**
   * Flips the panel to the other side when the viewport has no room. Turn it off only in
   * documentation previews, where the card clips what flips out of it.
   */
  avoidCollisions?: boolean;
  /** The key of the entry the person is reading, marked with `aria-current`. */
  current?: string;
  /** Opens the panel from the first render when the state is not owned with `open`. */
  defaultOpen?: boolean;
  /** The sections the page shows now, in its order; with none, nothing renders. */
  items: readonly SectionMenuItem[];
  /** Names the button, the panel and its list, such as "Go to a section". */
  label: string;
  /** Runs when the panel opens or closes; pair it with `open` to own the state. */
  onOpenChange?: (open: boolean) => void;
  /**
   * Runs with the key of the chosen entry, once the panel is closed: the product scrolls to the
   * place and moves the focus to it.
   */
  onSelect: (key: string) => void;
  /** Whether the panel is open, when the product owns the state. */
  open?: boolean;
}

function EntryButton({
  current,
  entry: { key, label, progress },
  nested = false,
  onChoose,
}: {
  current: boolean;
  entry: SectionMenuEntry;
  nested?: boolean;
  onChoose: (key: string) => void;
}) {
  return (
    <button
      type="button"
      aria-current={current ? 'location' : undefined}
      onClick={() => onChoose(key)}
      className={cn(
        'relative flex min-h-control-sm w-full cursor-pointer items-center gap-2 rounded-control py-1 pe-3 text-start transition-control',
        nested ? 'ps-6 text-style-body-sm' : 'ps-3 text-style-label',
        current
          ? "bg-action-subtle text-action-text before:absolute before:inset-y-2 before:start-0 before:w-1 before:rounded-full before:bg-action before:content-['']"
          : 'text-fg hover:bg-surface-sunken',
      )}
    >
      <span className="min-w-0 flex-1 break-words">{label}</span>
      {progress && ' '}
      {progress && (
        <span
          className={cn(
            'flex-none text-style-body-sm font-normal tabular-nums',
            !current && 'text-fg-muted',
          )}
        >
          {progress}
        </span>
      )}
    </button>
  );
}

/**
 * An icon button in the title line of a long page, before its primary button, that opens over the
 * page the list of its sections, to reach one without scrolling. It shows at every width.
 * Choosing an entry closes the panel and hands its key to the product, which moves the scroll and
 * the focus; Escape and a press outside close it and return the focus to the button.
 */
export function SectionMenu({
  avoidCollisions = true,
  current,
  defaultOpen = false,
  items,
  label,
  onOpenChange,
  onSelect,
  open,
}: SectionMenuProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const chosen = useRef<string | undefined>(undefined);
  // Opened by the person the focus moves to the first entry; opened on mount it stays put.
  const moveFocus = useRef(false);
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  if (items.length === 0) return null;

  const setOpen = (next: boolean) => {
    if (open === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };
  const changeOpen = (next: boolean) => {
    moveFocus.current = next;
    setOpen(next);
    if (next) return;
    // After a press outside the Popover leaves the focus where the press landed. It comes back to
    // the button unless the person pressed another control, such as a field.
    setTimeout(() => {
      const { activeElement } = document;
      if (!(activeElement instanceof HTMLElement) || activeElement.tabIndex < 0)
        triggerRef.current?.focus({ preventScroll: true });
    });
  };
  const choose = (key: string) => {
    chosen.current = key;
    setOpen(false);
  };

  return (
    <Popover
      label={label}
      align="end"
      avoidCollisions={avoidCollisions}
      open={open ?? ownOpen}
      onOpenChange={changeOpen}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        // Radix places the panel after its first frame: a plain focus() would scroll the page.
        if (moveFocus.current)
          listRef.current?.querySelector('button')?.focus({ preventScroll: true });
        moveFocus.current = false;
      }}
      className="w-72 p-1"
      trigger={
        <IconButton
          ref={triggerRef}
          type="button"
          variant="secondary"
          icon={TableOfContents}
          aria-label={label}
          // The Popover returns the focus here when it closes; only then can the product move it on.
          onFocus={() => {
            const key = chosen.current;
            chosen.current = undefined;
            if (key !== undefined) onSelect(key);
          }}
        />
      }
    >
      <ul ref={listRef} aria-label={label} className="m-0 flex list-none flex-col gap-1 p-0">
        {items.map(({ items: groups = [], ...entry }) => (
          <li key={entry.key}>
            <EntryButton entry={entry} current={entry.key === current} onChoose={choose} />
            {groups.length > 0 && (
              <ul className="m-0 flex list-none flex-col p-0">
                {groups.map((group) => (
                  <li key={group.key}>
                    <EntryButton
                      nested
                      entry={group}
                      current={group.key === current}
                      onChoose={choose}
                    />
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </Popover>
  );
}
