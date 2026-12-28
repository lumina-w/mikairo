import { LogOut, type LucideIcon } from 'lucide-react';
import { cloneElement, type ReactElement, type ReactNode, useRef, useState } from 'react';
import { Avatar } from '@/components/atoms/avatar/avatar';
import { Button } from '@/components/atoms/button/button';
import { Divider } from '@/components/atoms/divider/divider';
import { Popover } from '@/components/atoms/popover/popover';
import { Text } from '@/components/atoms/text/text';
import { NavItem } from '@/components/molecules/nav-item/nav-item';

/** One page of the account, such as the profile or the settings. */
export interface AccountMenuLink {
  /** Marks the open page. */
  current?: boolean;
  /** A Lucide icon before the label, imported from `lucide-react` by the product; decorative. */
  icon: LucideIcon;
  /** The name of the page, in the product's language, such as "Settings". */
  label: string;
  /** The product's router link, such as `<Link to="/settings" />`, with no content. */
  link: ReactElement<{ onClick?: () => void }>;
}

/** The action that ends the session. */
export interface AccountMenuSignOut {
  /** The text of the button, in the product's language, such as "Sign out". */
  label: string;
  /** Runs after the panel closes; the product asks for a confirmation when it needs one. */
  onSelect: () => void;
}

export interface AccountMenuProps {
  /**
   * Flips the panel over the trigger when there is no room below. Turn it off in documentation
   * previews, where the card clips what flips out of it.
   */
  avoidCollisions?: boolean;
  /** Quick preferences, such as the language and the theme, each with its own visible label. */
  children?: ReactNode;
  /** The account's email address, under the name. */
  email: string;
  /** Names the trigger and the panel, such as "Account of Ana Torres". */
  label: string;
  /** The pages of the account, in order. */
  links: AccountMenuLink[];
  /** The person's name, or the start of the email when there is no name. */
  name: string;
  /** Runs when the panel opens or closes; pair it with `open` to own the state. */
  onOpenChange?: (open: boolean) => void;
  /** Whether the panel is open, when the product owns the state. */
  open?: boolean;
  /** The address of the person's photo; their initials show without it. */
  photo?: string;
  /** The button at the foot of the panel. */
  signOut: AccountMenuSignOut;
}

/**
 * The person's avatar as a button that opens a panel with their name and email, the pages of the
 * account, quick preferences and the way to sign out. The panel holds links and controls, so it is
 * a dialog that Tab walks through, not an ARIA menu.
 */
export function AccountMenu({
  avoidCollisions,
  children,
  email,
  label,
  links,
  name,
  onOpenChange,
  open,
  photo,
  signOut,
}: AccountMenuProps) {
  const [ownOpen, setOwnOpen] = useState(false);
  const pages = useRef<HTMLUListElement>(null);
  const setOpen = (next: boolean) => {
    if (open === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };
  return (
    <Popover
      align="end"
      avoidCollisions={avoidCollisions}
      className="w-72"
      label={label}
      open={open ?? ownOpen}
      onOpenChange={setOpen}
      onOpenAutoFocus={(event) => {
        // Radix skips links and would land on the preferences, past the pages.
        event.preventDefault();
        pages.current?.querySelector('a')?.focus({ preventScroll: true });
      }}
      trigger={
        <button
          type="button"
          aria-label={label}
          className="inline-flex size-tap flex-none cursor-pointer items-center justify-center rounded-full transition-control hover:bg-surface-sunken active:scale-[0.97]"
        >
          <Avatar name={name} src={photo} size="sm" />
        </button>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <Avatar name={name} src={photo} />
          <div className="flex min-w-0 flex-col">
            <Text as="p" variant="label" className="truncate">
              {name}
            </Text>
            <Text as="p" variant="caption" tone="muted" className="truncate">
              {email}
            </Text>
          </div>
        </div>
        <Divider />
        <ul ref={pages} className="m-0 flex list-none flex-col gap-1 p-0">
          {links.map((item) => (
            <li key={item.label}>
              <NavItem
                asChild
                layout="row"
                icon={item.icon}
                label={item.label}
                current={item.current}
              >
                {cloneElement(item.link, { onClick: () => setOpen(false) })}
              </NavItem>
            </li>
          ))}
        </ul>
        {children && (
          <>
            <Divider />
            <div className="flex flex-col gap-3">{children}</div>
          </>
        )}
        <Divider />
        <Button
          variant="secondary"
          icon={LogOut}
          fullWidth
          onClick={() => {
            setOpen(false);
            signOut.onSelect();
          }}
        >
          {signOut.label}
        </Button>
      </div>
    </Popover>
  );
}
