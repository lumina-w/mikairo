import { render, screen, within } from '@testing-library/react';
import { Bell, CalendarDays, Settings } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { NavItem } from '@/components/molecules/nav-item';
import { SettingsTemplate } from '@/components/templates/settings-template';

function Example() {
  return (
    <SettingsTemplate
      navLabel="Settings"
      nav={[
        <NavItem key="general" icon={Settings} label="General" href="/settings" current />,
        <NavItem key="calendar" icon={CalendarDays} label="Calendar" href="/settings/calendar" />,
        <NavItem key="alerts" icon={Bell} label="Notifications" href="/settings/notifications" />,
      ]}
    >
      <p>Profile</p>
    </SettingsTemplate>
  );
}

describe('SettingsTemplate', () => {
  it('names the sub-navigation and lists its pages (WCAG 1.3.1)', () => {
    render(<Example />);
    const nav = screen.getByRole('navigation', { name: 'Settings', hidden: true });
    expect(within(nav).getAllByRole('listitem', { hidden: true })).toHaveLength(3);
  });

  it('marks the current page (WCAG 2.4.8)', () => {
    render(<Example />);
    expect(screen.getByRole('link', { name: 'General', hidden: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('shows the sub-navigation from 720 px of its own width, not of the window', () => {
    const { container } = render(<Example />);
    expect(container.firstElementChild).toHaveClass('@container', 'w-full');
    const nav = screen.getByRole('navigation', { name: 'Settings', hidden: true });
    expect(nav).toHaveClass('hidden', '@wide:block');
    expect(nav.className).not.toMatch(/(^|\s)(sm|md|lg|xl):/);
  });

  it('hides the sub-navigation on a phone and shows it on a desktop', () => {
    const { rerender } = render(
      <SettingsTemplate layout="mobile" navLabel="Settings" nav={[]}>
        <p>Profile</p>
      </SettingsTemplate>,
    );
    const nav = () => screen.getByRole('navigation', { name: 'Settings', hidden: true });
    expect(nav()).toHaveClass('hidden');
    expect(nav()).not.toHaveClass('@wide:block');
    rerender(
      <SettingsTemplate layout="desktop" navLabel="Settings" nav={[]}>
        <p>Profile</p>
      </SettingsTemplate>,
    );
    expect(nav()).toHaveClass('block');
    expect(nav()).not.toHaveClass('hidden');
  });

  it('renders the content beside the sub-navigation, up to 720 px wide', () => {
    const { container } = render(<Example />);
    const content = container.querySelector('[data-part="content"]');
    expect(content).toHaveClass('max-w-180');
    expect(within(content as HTMLElement).getByText('Profile')).toBeInTheDocument();
  });

  it('scrolls only the content, from a 768 px window', () => {
    const { container } = render(<Example />);
    expect(container.firstElementChild).toHaveAttribute('data-scroll', 'content');
    expect(container.querySelector('[data-part="content"]')).toHaveClass(
      'scrollbar-brand',
      'md:overflow-y-auto',
    );
    expect(screen.getByRole('list', { hidden: true })).not.toHaveClass('sticky');
  });

  it('starts another page at its top', () => {
    const page = (key: string) => (
      <SettingsTemplate page={key} navLabel="Settings" nav={[]}>
        <p>{key}</p>
      </SettingsTemplate>
    );
    const { container, rerender } = render(page('general'));
    const content = () => container.querySelector('[data-part="content"]');
    const before = content();
    rerender(page('general'));
    expect(content()).toBe(before);
    rerender(page('focus'));
    expect(content()).not.toBe(before);
  });

  it('leads to the other pages from the content only where the sub-navigation hides', () => {
    const { container } = render(
      <SettingsTemplate
        navLabel="Settings"
        nav={[]}
        back={<a href="/settings">All settings</a>}
        index={<a href="/settings/focus">Focus</a>}
      >
        <p>Profile</p>
      </SettingsTemplate>,
    );
    const content = container.querySelector('[data-part="content"]');
    expect(content).toHaveTextContent('All settingsProfileFocus');
    for (const part of ['back', 'index'])
      expect(container.querySelector(`[data-part="${part}"]`)).toHaveClass('@wide:hidden');
  });

  it('draws the items as rows', () => {
    render(<Example />);
    expect(screen.getByRole('link', { name: 'Calendar', hidden: true })).toHaveAttribute(
      'data-layout',
      'row',
    );
  });

  it('puts the sub-navigation before the content (WCAG 1.3.2)', () => {
    const { container } = render(<Example />);
    const nav = screen.getByRole('navigation', { name: 'Settings', hidden: true });
    expect(nav.compareDocumentPosition(container.querySelector('[data-part="content"]')!)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });
});
