import type { ComponentProps } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  NoticeRow,
  type NoticeRowProps,
  type NoticeRowType,
} from '@/components/molecules/notice-row';

/** A stand-in for a router's Link: it renders an `a` from its `to`. */
function RouterLink({ children, to, ...props }: ComponentProps<'a'> & { to: string }) {
  return (
    <a href={to} data-router="" {...props}>
      {children}
    </a>
  );
}

const base = {
  type: 'milestone',
  title: '7 days in a row of Water',
  detail: 'Water',
  createdAt: '2026-12-21T13:05:00Z',
  locale: 'en-US',
  timeZone: 'UTC',
} satisfies NoticeRowProps;

const when = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'UTC',
}).format(new Date('2026-12-21T13:05:00Z'));

/** The text as Testing Library matches it, every run of white space as one space. */
const plain = (text: string) => text.replace(/\s+/g, ' ');

const types: NoticeRowType[] = [
  'calendar_link_broken',
  'calendar_sync_error',
  'checkpoint_unplanned',
  'review_open',
  'streak_lost',
  'checkpoint_window_open',
  'export_ready',
  'goal_closed',
  'goal_progress',
  'habit_horizon_closed',
  'limit_proposal',
  'milestone',
  'report_ready',
];

describe('NoticeRow', () => {
  it('shows the title, the detail and when, in a time element (WCAG 1.3.1)', () => {
    render(<NoticeRow {...base} />);
    expect(screen.getByText('7 days in a row of Water')).toBeInTheDocument();
    expect(screen.getByText('Water')).toBeInTheDocument();
    const time = screen.getByText(plain(when));
    expect(time.tagName).toBe('TIME');
    expect(time).toHaveAttribute('dateTime', '2026-12-21T13:05:00Z');
  });

  it('formats the time in the locale and time zone', () => {
    render(<NoticeRow {...base} locale="es-CO" timeZone="America/Bogota" />);
    const local = new Intl.DateTimeFormat('es-CO', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'America/Bogota',
    }).format(new Date('2026-12-21T13:05:00Z'));
    expect(screen.getByText(plain(local))).toBeInTheDocument();
  });

  it('holds the time alone without a detail', () => {
    const { container } = render(<NoticeRow {...base} detail={undefined} />);
    expect(container.querySelector('[data-part="detail"]')).toBeNull();
  });

  it.each(types)('draws a decorative icon for %s', (type) => {
    const { container } = render(<NoticeRow {...base} type={type} />);
    const root = container.firstElementChild!;
    expect(root).toHaveAttribute('data-type', type);
    const icon = root.querySelector('[data-part="icon"]')!;
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icon.querySelector('svg')).not.toBeNull();
  });

  it('marks an unread notice with a bolder title and a named dot, not by colour alone (WCAG 1.4.1)', () => {
    const { container } = render(<NoticeRow {...base} unread unreadLabel="Unread" />);
    expect(container.firstElementChild).toHaveAttribute('data-unread', '');
    expect(screen.getByText('Unread')).toBeInTheDocument();
    expect(container.querySelector('[data-part="dot"]')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('[data-part="title"]')).toHaveClass('text-style-label');
  });

  it('shows a read notice without the dot', () => {
    const { container } = render(<NoticeRow {...base} />);
    expect(container.firstElementChild).not.toHaveAttribute('data-unread');
    expect(container.querySelector('[data-part="dot"]')).toBeNull();
    expect(container.querySelector('[data-part="title"]')).toHaveClass('text-style-body-sm');
  });

  it('is a link named by its parts and runs onOpen from Enter and a click (WCAG 2.1.1, 2.4.4)', async () => {
    const onOpen = vi.fn();
    const user = userEvent.setup();
    render(<NoticeRow {...base} href="#water" unread unreadLabel="Unread" onOpen={onOpen} />);
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '#water');
    expect(link).toHaveAccessibleName(`7 days in a row of Water Water ${plain(when)} Unread`);
    link.focus();
    await user.keyboard('{Enter}');
    expect(onOpen).toHaveBeenCalledTimes(1);
    await user.click(link);
    expect(onOpen).toHaveBeenCalledTimes(2);
  });

  it('renders a router link with asChild and keeps its own click handler', async () => {
    const onOpen = vi.fn();
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(
      <NoticeRow {...base} asChild onOpen={onOpen}>
        <RouterLink to="/habits/1" onClick={onClick} />
      </NoticeRow>,
    );
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('data-router');
    expect(link).toHaveAttribute('href', '/habits/1');
    await user.click(link);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('is static without a link and says why', () => {
    render(<NoticeRow {...base} targetDeletedLabel="The habit was deleted" />);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('The habit was deleted')).toBeInTheDocument();
  });

  it('keeps the deleted reason off a linked row', () => {
    render(<NoticeRow {...base} href="#water" targetDeletedLabel="The habit was deleted" />);
    expect(screen.queryByText('The habit was deleted')).toBeNull();
  });

  it('renders as a list item with a divider (WCAG 1.3.1)', () => {
    render(
      <ul>
        <NoticeRow {...base} as="li" divider />
      </ul>,
    );
    const item = screen.getByRole('listitem');
    expect(item).toHaveClass('not-first:border-t');
  });

  it('is at least 44 px high (WCAG 2.5.8)', () => {
    const { container } = render(<NoticeRow {...base} href="#water" />);
    expect(container.querySelector('a')).toHaveClass('min-h-tap');
  });

  it('opens its detail in a dialog as a button (WCAG 4.1.2)', async () => {
    const onOpen = vi.fn();
    render(
      <NoticeRow
        dialog
        type="streak_lost"
        title="You lost your streak"
        createdAt="2026-11-09T12:00:00Z"
        locale="en"
        onOpen={onOpen}
      />,
    );
    const row = screen.getByRole('button', { name: /You lost your streak/ });
    expect(row).toHaveAttribute('aria-haspopup', 'dialog');
    await userEvent.click(row);
    expect(onOpen).toHaveBeenCalledOnce();
  });
});
