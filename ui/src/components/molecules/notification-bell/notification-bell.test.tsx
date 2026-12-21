import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { NotificationBell } from '@/components/molecules/notification-bell';

describe('NotificationBell', () => {
  it('is a 44 px link to the Notifications page named with the unread count', () => {
    render(<NotificationBell href="/notifications" count={3} label="Notifications, 3 unread" />);
    const bell = screen.getByRole('link', { name: 'Notifications, 3 unread' });
    expect(bell).toHaveAttribute('href', '/notifications');
    expect(bell.className).toContain('size-tap');
    expect(bell.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('shows the count over the corner of the bell, capped at 9+', () => {
    const { container, rerender } = render(
      <NotificationBell href="/notifications" count={3} label="Notifications, 3 unread" />,
    );
    expect(container.querySelector('[data-part="count"]')).toHaveTextContent(/^3$/);
    expect(container.querySelector('[data-part="badge"]')?.className).toContain('absolute');
    rerender(
      <NotificationBell href="/notifications" count={14} label="Notifications, 14 unread" />,
    );
    expect(container.querySelector('[data-part="count"]')).toHaveTextContent(/^9\+$/);
  });

  it('shows no badge without unread notices', () => {
    const { container } = render(
      <NotificationBell href="/notifications" count={0} label="Notifications" />,
    );
    expect(container.querySelector('[data-part="badge"]')).toBeNull();
    expect(screen.getByRole('link', { name: 'Notifications' })).toBeInTheDocument();
  });

  it('marks the current page with aria-current and the action-subtle fill', () => {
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

  it('takes the focus with Tab', async () => {
    render(<NotificationBell href="/notifications" count={1} label="Notifications, 1 unread" />);
    await userEvent.tab();
    expect(screen.getByRole('link')).toHaveFocus();
  });
});
