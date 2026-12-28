import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Settings, UserRound } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { AccountMenu, type AccountMenuProps } from '@/components/molecules/account-menu';
import type { ComponentProps } from 'react';

/** Stands in for the product's router link: it renders the anchor with the content the menu gives. */
function RouterLink({ to, children, ...rest }: ComponentProps<'a'> & { to: string }) {
  return (
    <a href={to} {...rest}>
      {children}
    </a>
  );
}

const label = 'Account of Ana Torres';

function build(props: Partial<AccountMenuProps> = {}) {
  const onSelect = vi.fn();
  const menu = (
    <AccountMenu
      label={label}
      name="Ana Torres"
      email="ana@example.com"
      links={[
        { icon: UserRound, label: 'My profile', link: <RouterLink to="#profile" />, current: true },
        { icon: Settings, label: 'Settings', link: <RouterLink to="#settings" /> },
      ]}
      signOut={{ label: 'Sign out', onSelect }}
      {...props}
    />
  );
  return { menu, onSelect };
}

const open = async () => {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: label }));
  return { user, panel: await screen.findByRole('dialog', { name: label }) };
};

describe('AccountMenu', () => {
  it('renders a closed button on the server', () => {
    const html = renderToStaticMarkup(build().menu);
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('ana@example.com');
  });

  it('names the trigger and the panel, and exposes its state (WCAG 4.1.2)', async () => {
    render(build().menu);
    const trigger = screen.getByRole('button', { name: label });
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    const { panel } = await open();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(within(panel).getByText('ana@example.com')).toBeInTheDocument();
  });

  it('lists the pages as links and marks the open one (WCAG 1.3.1)', async () => {
    render(build().menu);
    const { panel } = await open();
    expect(within(panel).getAllByRole('listitem')).toHaveLength(2);
    expect(within(panel).getByRole('link', { name: 'My profile' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(panel).getByRole('link', { name: 'Settings' })).not.toHaveAttribute(
      'aria-current',
    );
  });

  it('opens, walks and closes with the keyboard (WCAG 2.1.1, 2.4.3)', async () => {
    const user = userEvent.setup();
    render(build({ children: <button type="button">Theme</button> }).menu);
    await user.tab();
    const trigger = screen.getByRole('button', { name: label });
    expect(trigger).toHaveFocus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByRole('link', { name: 'My profile' })).toHaveFocus());
    await user.tab();
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Theme' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Sign out' })).toHaveFocus();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(trigger).toHaveFocus();
  });

  it('closes when a page is chosen', async () => {
    const onOpenChange = vi.fn();
    render(build({ onOpenChange }).menu);
    const { user, panel } = await open();
    await user.click(within(panel).getByRole('link', { name: 'Settings' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it('closes, then signs out', async () => {
    const { menu, onSelect } = build();
    render(menu);
    const { user, panel } = await open();
    await user.click(within(panel).getByRole('button', { name: 'Sign out' }));
    expect(onSelect).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('leaves the state to the product when it owns it', async () => {
    const onOpenChange = vi.fn();
    render(build({ open: false, onOpenChange }).menu);
    await userEvent.click(screen.getByRole('button', { name: label }));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('gives the trigger a 44 px target (WCAG 2.5.8)', () => {
    render(build().menu);
    expect(screen.getByRole('button', { name: label })).toHaveClass('size-tap');
  });
});
