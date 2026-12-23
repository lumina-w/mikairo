import type { ComponentProps } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SessionRow, type SessionRowProps } from '@/components/molecules/session-row';

/** A stand-in for a router's Link: it renders an `a` from its `to`. */
function RouterLink({ children, to, ...props }: ComponentProps<'a'> & { to: string }) {
  return (
    <a href={to} data-router="" {...props}>
      {children}
    </a>
  );
}

const base = {
  habit: 'Write the thesis',
  locale: 'en-US',
  timeZone: 'UTC',
  startedAt: '2026-12-21T13:00:00Z',
  endedAt: '2026-12-21T13:50:00Z',
  focusedSeconds: 3000,
  status: 'completed',
  statusLabel: 'Completed',
  planProgress: 75,
  planLabel: (percent) => `Plan ${percent}`,
  noPlanLabel: 'No plan',
} satisfies SessionRowProps;

/** The text as Testing Library matches it, every run of white space as one space. */
const plain = (text: string) => text.replace(/\s+/g, ' ');

const time = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'UTC',
});

describe('SessionRow', () => {
  it('marks when it ran and the focused time as time elements, the middle dot hidden (WCAG 1.3.1)', () => {
    render(<SessionRow {...base} />);
    expect(screen.getByText('Write the thesis')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
    const range = time.formatRange(
      new Date('2026-12-21T13:00:00Z'),
      new Date('2026-12-21T13:50:00Z'),
    );
    const when = screen.getByText(plain(range));
    expect(when.tagName).toBe('TIME');
    expect(when).toHaveAttribute('dateTime', '2026-12-21T13:00:00Z');
    expect(screen.getByText('Plan 75%')).toBeInTheDocument();
    const focused = screen.getByText('50 min');
    expect(focused).toHaveAttribute('dateTime', 'PT0H50M0S');
    expect(screen.getByText('·')).toHaveAttribute('aria-hidden', 'true');
  });

  it('says the status in words with an icon, the category dot only decorative (WCAG 1.4.1)', () => {
    const { container } = render(<SessionRow {...base} color="teal" />);
    const pill = container.querySelector('[data-tone]');
    expect(pill).toHaveTextContent('Completed');
    expect(pill?.querySelector('svg')).not.toBeNull();
    expect(container.querySelector('[data-color="teal"]')).toHaveAttribute('aria-hidden', 'true');
  });

  it('is a native link reached with Tab, and a static row is skipped (WCAG 2.1.1)', async () => {
    render(
      <>
        <SessionRow {...base} />
        <SessionRow {...base} href="/sessions/1/summary" />
      </>,
    );
    await userEvent.tab();
    const link = screen.getByRole('link');
    expect(link).toHaveFocus();
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('href', '/sessions/1/summary');
  });

  it('says there is no plan when the progress is null', () => {
    render(<SessionRow {...base} planProgress={null} />);
    expect(screen.getByText('No plan')).toBeInTheDocument();
  });

  it('rounds and caps the plan percentage', () => {
    const { rerender } = render(<SessionRow {...base} planProgress={66.67} />);
    expect(screen.getByText('Plan 67%')).toBeInTheDocument();
    rerender(<SessionRow {...base} planProgress={120} />);
    expect(screen.getByText('Plan 100%')).toBeInTheDocument();
  });

  it.each([
    [45, '45 sec'],
    [3000, '50 min'],
    [3600, '1 hr'],
    [4800, '1 hr 20 min'],
    [-5, '0 sec'],
  ])('formats %i focused seconds as %s', (seconds, text) => {
    render(<SessionRow {...base} focusedSeconds={seconds} />);
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it.each([
    ['completed', 'success'],
    ['interrupted', 'neutral'],
    ['in_progress', 'info'],
  ] as const)('tones the %s status as %s', (status, tone) => {
    const { container } = render(<SessionRow {...base} status={status} statusLabel={status} />);
    expect(container.querySelector('[data-tone]')).toHaveAttribute('data-tone', tone);
    expect(container.firstElementChild).toHaveAttribute('data-status', status);
  });

  it('shows only the start of a session that still runs', () => {
    render(<SessionRow {...base} status="in_progress" statusLabel="In progress" endedAt={null} />);
    expect(
      screen.getByText(plain(time.format(new Date('2026-12-21T13:00:00Z')))),
    ).toBeInTheDocument();
  });

  it('is a static row without a link', () => {
    render(<SessionRow {...base} />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('is itself the link to the session with href, named by its content (WCAG 2.4.4)', () => {
    render(<SessionRow {...base} href="/sessions/1/summary" />);
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/sessions/1/summary');
    expect(link).toHaveAccessibleName(/Write the thesis Completed .* Plan 75% 50 min/);
  });

  it('renders a router link with asChild', () => {
    render(
      <SessionRow {...base} asChild>
        <RouterLink to="/sessions/1/summary" />
      </SessionRow>,
    );
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('data-router');
    expect(link).toHaveAttribute('href', '/sessions/1/summary');
    expect(link).toHaveTextContent('Write the thesis');
  });

  it('formats the numbers in the locale', () => {
    render(<SessionRow {...base} locale="es-CO" planProgress={50} />);
    expect(
      screen.getByText(
        plain(`Plan ${new Intl.NumberFormat('es-CO', { style: 'percent' }).format(0.5)}`),
      ),
    ).toBeInTheDocument();
  });

  it('renders as a list item with a divider and a hidden category dot', () => {
    render(
      <ul>
        <SessionRow {...base} as="li" divider color="teal" />
      </ul>,
    );
    const item = screen.getByRole('listitem');
    expect(item).toHaveClass('not-first:border-t');
    expect(item.querySelector('[data-color="teal"]')).toHaveAttribute('aria-hidden', 'true');
  });
});
