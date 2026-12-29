import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ComponentProps, useState } from 'react';
import { CalendarCheck, Settings, Target } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import { NavItem } from '@/components/molecules/nav-item';
import { SideNav, type SideNavLayout, type SideNavProfile } from '@/components/organisms/side-nav';

function RouterLink({ children, to, ...rest }: ComponentProps<'a'> & { to: string }) {
  return (
    <a href={to} {...rest}>
      {children}
    </a>
  );
}

const profile: SideNavProfile = {
  label: 'Profile',
  name: 'Ana Torres',
  detail: 'ana@example.com',
  link: <RouterLink to="/settings" />,
};

function Collapsible({
  layout = 'sidebar',
  onChange,
  start = false,
}: {
  layout?: SideNavLayout;
  onChange?: (collapsed: boolean) => void;
  start?: boolean;
}) {
  const [collapsed, setCollapsed] = useState(start);
  return (
    <SideNav
      label="Main"
      productName="Mi Kairo"
      layout={layout}
      profile={profile}
      collapse={{
        collapsed,
        collapseLabel: 'Collapse the menu',
        expandLabel: 'Expand the menu',
        onCollapsedChange: (next) => {
          onChange?.(next);
          setCollapsed(next);
        },
      }}
    >
      <NavItem href="/today" icon={CalendarCheck} label="Today" current />
      <NavItem href="/goals" icon={Target} label="Goals" />
    </SideNav>
  );
}

function renderNav(layout?: SideNavLayout, withSecondary = true) {
  return render(
    <SideNav
      label="Main"
      productName="Mi Kairo"
      layout={layout}
      secondary={
        withSecondary ? <NavItem href="/settings" icon={Settings} label="Settings" /> : undefined
      }
    >
      <NavItem href="/today" icon={CalendarCheck} label="Today" current />
      <NavItem href="/goals" icon={Target} label="Goals" />
    </SideNav>,
  );
}

describe('SideNav', () => {
  it('is a named navigation landmark with the logo and two lists (WCAG 1.1.1, 1.3.1, 2.4.1)', () => {
    renderNav('sidebar');
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('img', { name: 'Mi Kairo' })).toBeInTheDocument();
    const lists = within(nav).getAllByRole('list');
    expect(lists).toHaveLength(2);
    expect(within(lists[1] as HTMLElement).getByRole('link', { name: 'Settings' })).toBeVisible();
    expect(nav.querySelector('[data-orientation="horizontal"]')).not.toBeNull();
  });

  it('gives its items the row layout and shows the wordmark as a sidebar', () => {
    renderNav('sidebar');
    expect(screen.getByRole('navigation').className).toContain('w-sidebar');
    expect(screen.getByRole('link', { name: 'Today' })).toHaveAttribute('data-layout', 'row');
    expect(screen.getByText('Mi Kairo')).toBeInTheDocument();
  });

  it('keeps the names of its icons as a rail, with the mark alone (WCAG 1.1.1, 2.4.8)', () => {
    renderNav('rail');
    expect(screen.getByRole('navigation').className).toContain('w-rail');
    const today = screen.getByRole('link', { name: 'Today' });
    expect(today).toHaveAttribute('data-layout', 'rail');
    expect(today).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByText('Mi Kairo')).toBeNull();
  });

  it('is a rail that grows into the sidebar from 1024 px by default (WCAG 1.4.10)', () => {
    renderNav();
    const nav = screen.getByRole('navigation');
    expect(nav).toHaveAttribute('data-layout', 'responsive');
    expect(nav.className).toContain('lg:w-sidebar');
    expect(screen.getByRole('link', { name: 'Today' })).toHaveAttribute(
      'data-layout',
      'responsive',
    );
    expect(screen.getAllByRole('img', { name: 'Mi Kairo' })).toHaveLength(2);
  });

  it('puts every item on its own row, also items passed inside a fragment', () => {
    render(
      <SideNav
        label="Main"
        productName="Mi Kairo"
        layout="rail"
        secondary={
          <>
            <NavItem href="#shop" icon={Target} label="Shop" />
            <NavItem href="#settings" icon={Settings} label="Settings" />
          </>
        }
      >
        <NavItem href="#today" icon={CalendarCheck} label="Today" />
      </SideNav>,
    );
    const [, secondary] = screen.getAllByRole('list');
    const rows = within(secondary!).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]!).getByRole('link', { name: 'Shop' })).toBeInTheDocument();
    expect(within(rows[1]!).getByRole('link', { name: 'Settings' })).toBeInTheDocument();
  });

  it('scrolls the column by itself when the window is too short for every item (WCAG 1.4.10)', () => {
    render(
      <SideNav label="Main" productName="Mi Kairo">
        <NavItem href="#today" icon={CalendarCheck} label="Today" />
      </SideNav>,
    );
    expect(screen.getByRole('navigation', { name: 'Main' })).toHaveClass('overflow-y-auto');
  });

  it('leaves the divider out without secondary items', () => {
    renderNav('sidebar', false);
    const nav = screen.getByRole('navigation');
    expect(within(nav).getAllByRole('list')).toHaveLength(1);
    expect(nav.querySelector('[data-orientation="horizontal"]')).toBeNull();
  });

  it('folds the sidebar into the rail with a named toggle that says its state (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Collapsible onChange={onChange} />);
    const nav = screen.getByRole('navigation', { name: 'Main' });
    const collapse = screen.getByRole('button', { name: 'Collapse the menu' });
    expect(collapse).toHaveAttribute('aria-expanded', 'true');
    expect(nav).toHaveClass('w-sidebar');
    await user.click(collapse);
    expect(onChange).toHaveBeenCalledWith(true);
    expect(nav).toHaveAttribute('data-collapsed', 'true');
    expect(nav).toHaveClass('w-rail');
    expect(screen.getByRole('link', { name: 'Today' })).toHaveAttribute('data-layout', 'rail');
    const expand = screen.getByRole('button', { name: 'Expand the menu' });
    expect(expand).toHaveAttribute('aria-expanded', 'false');
    await user.click(expand);
    expect(onChange).toHaveBeenLastCalledWith(false);
    expect(nav).toHaveClass('w-sidebar');
  });

  it('names each icon in a Tooltip while folded, on focus too (WCAG 1.4.13)', async () => {
    const user = userEvent.setup();
    render(<Collapsible start />);
    await user.tab();
    await user.tab();
    expect(screen.getByRole('link', { name: 'Today' })).toHaveFocus();
    expect(await screen.findByText('Today', { selector: '[data-side]' })).toBeInTheDocument();
  });

  it('shows the toggle of a responsive SideNav from 1024 px only and leaves it out of a rail', () => {
    const { unmount } = render(<Collapsible layout="responsive" />);
    expect(
      screen.getByRole('button', { name: 'Collapse the menu' }).closest('[data-part="toggle"]'),
    ).toHaveClass('hidden', 'lg:flex');
    unmount();
    render(<Collapsible layout="rail" />);
    expect(screen.queryByRole('button', { name: /the menu/ })).toBeNull();
  });

  it('ends with a profile link named by its label, the name and the detail (WCAG 2.4.4)', () => {
    render(<Collapsible />);
    const link = screen.getByRole('link', {
      name: 'Profile: Ana Torres ana@example.com',
    });
    expect(link).toHaveAttribute('href', '/settings');
    expect(link.closest('[data-part="profile"]')).toHaveClass('mt-auto', 'border-t');
  });

  it('keeps the name of the profile link when folded, with the text kept for assistive technology (WCAG 1.1.1)', () => {
    render(<Collapsible start />);
    const link = screen.getByRole('link', {
      name: 'Profile: Ana Torres ana@example.com',
    });
    expect(link.querySelector('[data-part="profile-text"]')).toHaveClass('sr-only');
  });

  it('names each group of destinations, also where the rail hides the titles (WCAG 1.3.1)', () => {
    const groups = [
      { label: 'My day', items: <NavItem href="/today" icon={CalendarCheck} label="Today" /> },
      { label: 'My plan', items: <NavItem href="/goals" icon={Target} label="Goals" /> },
    ];
    const { rerender } = render(
      <SideNav label="Main" productName="Mi Kairo" layout="sidebar" groups={groups} />,
    );
    const plan = screen.getByRole('list', { name: 'My plan' });
    expect(within(plan).getByRole('link', { name: 'Goals' })).toBeInTheDocument();
    expect(screen.getByText('My day')).not.toHaveClass('sr-only');
    rerender(<SideNav label="Main" productName="Mi Kairo" layout="rail" groups={groups} />);
    expect(screen.getByRole('list', { name: 'My day' })).toBeInTheDocument();
    expect(screen.getByText('My day')).toHaveClass('sr-only');
  });

  it('scrolls its items on a low screen and keeps the logo and the profile (WCAG 1.4.10)', () => {
    render(<Collapsible />);
    const items = screen.getByRole('navigation').querySelector('[data-part="items"]');
    expect(items).toHaveClass('min-h-0', 'overflow-y-auto');
    expect(items).toContainElement(screen.getByRole('link', { name: 'Today' }));
    expect(items).not.toContainElement(screen.getByRole('link', { name: /Ana Torres/ }));
  });
});
