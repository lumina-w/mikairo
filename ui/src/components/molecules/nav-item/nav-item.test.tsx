import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CalendarCheck, Ellipsis } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import { NavItem, NavItemLayoutProvider } from '@/components/molecules/nav-item';

describe('NavItem', () => {
  it('is a link named by its label, with a hidden icon', () => {
    render(<NavItem href="/today" icon={CalendarCheck} label="Today" />);
    const item = screen.getByRole('link', { name: 'Today' });
    expect(item).toHaveAttribute('href', '/today');
    expect(item.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(item.className).toContain('h-tap');
  });

  it('marks the open page with aria-current and the action-subtle fill', () => {
    render(<NavItem href="/today" icon={CalendarCheck} label="Today" current />);
    const item = screen.getByRole('link');
    expect(item).toHaveAttribute('aria-current', 'page');
    expect(item.className).toContain('bg-action-subtle');
    expect(item.className).toContain('font-semibold');
  });

  it('puts the pill behind the icon and the label under it in the bar', () => {
    render(<NavItem href="/today" icon={CalendarCheck} label="Today" layout="bar" current />);
    const item = screen.getByRole('link', { name: 'Today' });
    const pill = item.querySelector('[data-part="pill"]');
    expect(pill?.className).toContain('bg-action-subtle');
    expect(pill?.querySelector('svg')).not.toBeNull();
    expect(item.className).toContain('flex-col');
  });

  it('keeps the label for assistive technology only in the rail', () => {
    render(<NavItem href="/today" icon={CalendarCheck} label="Today" layout="rail" />);
    expect(screen.getByRole('link', { name: 'Today' })).toBeInTheDocument();
    expect(screen.getByText('Today').className).toContain('sr-only');
  });

  it('shows the label from 1024 px in the responsive layout', () => {
    render(<NavItem href="/today" icon={CalendarCheck} label="Today" layout="responsive" />);
    expect(screen.getByText('Today').className).toContain('lg:not-sr-only');
  });

  it('takes its layout from the provider unless it sets its own', () => {
    render(
      <NavItemLayoutProvider value="bar">
        <NavItem href="/today" icon={CalendarCheck} label="Today" />
        <NavItem href="/goals" icon={CalendarCheck} label="Goals" layout="row" />
      </NavItemLayoutProvider>,
    );
    expect(screen.getByRole('link', { name: 'Today' })).toHaveAttribute('data-layout', 'bar');
    expect(screen.getByRole('link', { name: 'Goals' })).toHaveAttribute('data-layout', 'row');
  });

  it('adds the badge label to the name of the item', () => {
    render(
      <NavItem
        href="/sessions"
        icon={CalendarCheck}
        label="Sessions"
        badge={{ count: 3, label: '3 sessions waiting' }}
      />,
    );
    expect(screen.getByRole('link', { name: 'Sessions 3 sessions waiting' })).toBeInTheDocument();
  });

  it('is a button that says it opens a dialog when it opens a panel', async () => {
    const onClick = vi.fn();
    render(<NavItem icon={Ellipsis} label="More" expanded={false} onClick={onClick} current />);
    const more = screen.getByRole('button', { name: 'More' });
    expect(more).toHaveAttribute('aria-haspopup', 'dialog');
    expect(more).toHaveAttribute('aria-expanded', 'false');
    expect(more).toHaveAttribute('aria-current', 'true');
    await userEvent.click(more);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('renders a router link with asChild', () => {
    render(
      <NavItem asChild icon={CalendarCheck} label="Today">
        <a href="/today" data-router="">
          {null}
        </a>
      </NavItem>,
    );
    const item = screen.getByRole('link', { name: 'Today' });
    expect(item).toHaveAttribute('data-router');
    expect(item.querySelector('svg')).not.toBeNull();
  });
});
