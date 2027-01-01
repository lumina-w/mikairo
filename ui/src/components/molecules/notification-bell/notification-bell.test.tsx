import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { NotificationBell } from '@/components/molecules/notification-bell';

describe('NotificationBell', () => {
  it('is a 44 px link to the Notifications page named with the unread count (WCAG 1.1.1, 2.4.4, 2.5.8)', () => {
    render(<NotificationBell href="/notifications" count={3} label="Notifications, 3 unread" />);
    const bell = screen.getByRole('link', { name: 'Notifications, 3 unread' });
    expect(bell).toHaveAttribute('href', '/notifications');
    expect(bell.className).toContain('size-tap');
    expect(bell.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('shows the count over the corner of the bell, capped at 9+, with the real count in the name (WCAG 1.3.1)', () => {
    const { container, rerender } = render(
      <NotificationBell href="/notifications" count={3} label="Notifications, 3 unread" />,
    );
    expect(container.querySelector('[data-part="count"]')).toHaveTextContent(/^3$/);
    // Placed from the start, so a wider 9+ grows away from the bell instead of over it.
    expect(container.querySelector('[data-part="badge"]')).toHaveClass(
      'absolute',
      'start-6',
      'top-1',
    );
    rerender(
      <NotificationBell href="/notifications" count={14} label="Notifications, 14 unread" />,
    );
    expect(container.querySelector('[data-part="count"]')).toHaveTextContent(/^9\+$/);
    expect(screen.getByRole('link')).toHaveAccessibleName('Notifications, 14 unread');
  });

  it('shows no badge without unread notices', () => {
    const { container } = render(
      <NotificationBell href="/notifications" count={0} label="Notifications" />,
    );
    expect(container.querySelector('[data-part="badge"]')).toBeNull();
    expect(screen.getByRole('link', { name: 'Notifications' })).toBeInTheDocument();
  });

  it('marks the current page with aria-current and the action-subtle fill (WCAG 4.1.2)', () => {
    render(<NotificationBell href="/notifications" count={0} label="Notifications" current />);
    const bell = screen.getByRole('link');
    expect(bell).toHaveAttribute('aria-current', 'page');
    expect(bell.className).toContain('bg-action-subtle');
  });

  it('renders a router link with asChild and keeps its own props', () => {
    render(
      <NotificationBell asChild count={2} label="Notifications, 2 unread">
        <a href="/notifications" data-router="">
          {null}
        </a>
      </NotificationBell>,
    );
    const bell = screen.getByRole('link', { name: 'Notifications, 2 unread' });
    expect(bell).toHaveAttribute('data-router');
    expect(bell.className).toContain('size-tap');
    expect(bell.querySelector('svg')).not.toBeNull();
  });

  it('takes the focus with Tab and opens with Enter (WCAG 2.1.1)', async () => {
    render(<NotificationBell href="/notifications" count={1} label="Notifications, 1 unread" />);
    const user = userEvent.setup();
    const opened = vi.fn((event: MouseEvent) => event.preventDefault());
    await user.tab();
    const bell = screen.getByRole('link');
    expect(bell).toHaveFocus();
    bell.addEventListener('click', opened);
    await user.keyboard('{Enter}');
    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('keeps the shared focus outline, with no outline or offset of its own (WCAG 2.4.7)', async () => {
    render(<NotificationBell href="/notifications" count={1} label="Notifications, 1 unread" />);
    await userEvent.setup().tab();
    const bell = screen.getByRole('link');
    expect(bell).toHaveFocus();
    expect(bell.className).not.toMatch(/outline/);
  });

  it('is a button when it opens a dialog (WCAG 4.1.2)', async () => {
    const onOpen = vi.fn();
    render(<NotificationBell count={2} label="Notifications, 2 unread" onOpen={onOpen} />);
    const bell = screen.getByRole('button', { name: 'Notifications, 2 unread' });
    expect(bell).toHaveAttribute('aria-haspopup', 'dialog');
    await userEvent.click(bell);
    expect(onOpen).toHaveBeenCalledOnce();
  });
});
