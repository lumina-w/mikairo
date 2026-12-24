import type { ComponentProps } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MiniTimer, type MiniTimerProps } from '@/components/organisms/mini-timer';

/** A stand-in for a router's Link: it renders an `a` from its `to`. */
function RouterLink({ children, to, ...props }: ComponentProps<'a'> & { to: string }) {
  return (
    <a href={to} data-router="" {...props}>
      {children}
    </a>
  );
}

const base: MiniTimerProps = {
  href: '/sessions/active',
  habit: 'Read',
  phase: 'focus',
  phaseLabel: 'Focus · cycle 2 of 4',
  time: 1085,
  timeLabel: '18 minutes 5 seconds left',
  rounding: 'ceil',
  locale: 'en',
  pauseLabel: 'Pause',
  resumeLabel: 'Resume',
  onPause: () => undefined,
  onResume: () => undefined,
};

describe('MiniTimer', () => {
  it('links to the session, named by the habit, the phase and the time in words (WCAG 2.4.4)', () => {
    render(<MiniTimer {...base} />);
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/sessions/active');
    expect(link).toHaveAccessibleName('Read Focus · cycle 2 of 4 18 minutes 5 seconds left');
    expect(link).not.toContainElement(screen.queryByRole('timer'));
  });

  it('pauses with its button, which is not part of the link (WCAG 4.1.2)', async () => {
    const onPause = vi.fn();
    render(<MiniTimer {...base} onPause={onPause} />);
    const pause = screen.getByRole('button', { name: 'Pause' });
    expect(screen.getByRole('link')).not.toContainElement(pause);
    await userEvent.click(pause);
    expect(onPause).toHaveBeenCalledOnce();
  });

  it('resumes when paused', async () => {
    const onResume = vi.fn();
    render(<MiniTimer {...base} paused phaseLabel="Paused" onResume={onResume} />);
    await userEvent.click(screen.getByRole('button', { name: 'Resume' }));
    expect(onResume).toHaveBeenCalledOnce();
  });

  it('keeps the focus on the button when Pause becomes Resume (WCAG 2.4.3)', async () => {
    const { rerender } = render(<MiniTimer {...base} />);
    const button = screen.getByRole('button', { name: 'Pause' });
    button.focus();
    rerender(<MiniTimer {...base} paused phaseLabel="Paused" />);
    expect(screen.getByRole('button', { name: 'Resume' })).toBe(button);
    expect(button).toHaveFocus();
  });

  it('reaches the link, then the button, with Tab (WCAG 2.4.3)', async () => {
    render(<MiniTimer {...base} />);
    await userEvent.tab();
    expect(screen.getByRole('link')).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Pause' })).toHaveFocus();
  });

  it('fills a router link passed with asChild', () => {
    render(
      <MiniTimer {...base} href={undefined} asChild>
        <RouterLink to="/sessions/active?from=today" />
      </MiniTimer>,
    );
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/sessions/active?from=today');
    expect(link).toHaveAttribute('data-router');
    expect(link).toHaveTextContent('Read');
  });

  it('puts the habit and the phase on one line in the header', () => {
    render(<MiniTimer {...base} layout="header" phaseLabel="Focus" />);
    expect(screen.getByRole('link')).toHaveAccessibleName('Read · Focus 18 minutes 5 seconds left');
  });

  it('hides the phase dot and the digits, and reads the time in words (WCAG 1.1.1)', () => {
    const { container } = render(<MiniTimer {...base} />);
    const root = container.querySelector('[data-layout]')!;
    expect(root.firstElementChild).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('link')).toHaveAccessibleName(/18 minutes 5 seconds left$/);
    expect(screen.getByText('18:05').closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('writes the phase in the phase line, not only in the dot colour (WCAG 1.4.1)', () => {
    render(<MiniTimer {...base} phase="break" phaseLabel="Break · cycle 2 of 4" />);
    expect(screen.getByText('Break · cycle 2 of 4')).toBeVisible();
  });

  it('keeps the button at 44 px floating and 32 px in the header, the link over the rest (WCAG 2.5.8)', () => {
    const { rerender } = render(<MiniTimer {...base} />);
    expect(screen.getByRole('button', { name: 'Pause' })).toHaveClass('size-tap');
    expect(screen.getByRole('link')).toHaveClass('after:inset-0');
    rerender(<MiniTimer {...base} layout="header" phaseLabel="Focus" />);
    expect(screen.getByRole('button', { name: 'Pause' })).toHaveClass('size-8');
  });
});
