import { render, screen, within } from '@testing-library/react';
import { CalendarCheck, Settings, Target } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { NavItem } from '@/components/molecules/nav-item';
import { SideNav, type SideNavLayout } from '@/components/organisms/side-nav';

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

  it('leaves the divider out without secondary items', () => {
    renderNav('sidebar', false);
    const nav = screen.getByRole('navigation');
    expect(within(nav).getAllByRole('list')).toHaveLength(1);
    expect(nav.querySelector('[data-orientation="horizontal"]')).toBeNull();
  });
});
