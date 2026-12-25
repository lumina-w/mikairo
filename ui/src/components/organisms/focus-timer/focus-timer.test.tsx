import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FocusTimer, type FocusTimerProps } from '@/components/organisms/focus-timer';

const base: FocusTimerProps = {
  phase: 'focus',
  phaseLabel: 'Focus',
  phaseLength: 1500,
  remaining: 1085,
  remainingLabel: '18 minutes 5 seconds left',
  cycles: 4,
  cyclesCompleted: 1,
  cycleLabel: 'Cycle 2 of 4',
  locale: 'en-US',
  pauseLabel: 'Pause',
  resumeLabel: 'Resume',
  pausedLabel: 'Paused',
  finishLabel: 'Finish',
  skipBreakLabel: 'Skip break',
  onPause: () => undefined,
  onResume: () => undefined,
  onFinish: () => undefined,
  onSkipBreak: () => undefined,
};

describe('FocusTimer', () => {
  it('shows the time left as a quiet timer named in words, with the phase in a status region (WCAG 1.3.1, 2.2.2, 4.1.3)', () => {
    const { container } = render(<FocusTimer {...base} />);
    const timer = screen.getByRole('timer');
    expect(timer).toHaveTextContent('18:05');
    expect(timer).toHaveTextContent('18 minutes 5 seconds left');
    expect(timer).toHaveAttribute('aria-live', 'off');
    expect(screen.getByRole('status')).toHaveTextContent('Focus');
    expect(screen.getByRole('img', { name: 'Cycle 2 of 4' })).toBeInTheDocument();
    expect(container.querySelector('[data-phase="focus"]')).toBeInTheDocument();
  });

  it('draws a decorative ring that empties with the phase', () => {
    const { container } = render(<FocusTimer {...base} remaining={750} />);
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    const ring = container.querySelector('[data-tone]');
    expect(ring).toHaveAttribute('data-tone', 'streak');
    const arc = container.querySelector('[data-part="arc"]');
    const circumference = 2 * Math.PI * 124;
    expect(Number(arc?.getAttribute('stroke-dashoffset'))).toBeCloseTo(circumference / 2);
  });

  it('rounds a fraction of a second up, as a countdown', () => {
    render(<FocusTimer {...base} remaining={59.2} />);
    expect(screen.getByRole('timer')).toHaveTextContent('01:00');
  });

  it('offers Finish and Pause during focus, without Skip break (WCAG 2.2.2)', async () => {
    const onFinish = vi.fn();
    const onPause = vi.fn();
    render(<FocusTimer {...base} onFinish={onFinish} onPause={onPause} />);
    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Skip break' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }));
    await userEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(onFinish).toHaveBeenCalledOnce();
    expect(onPause).toHaveBeenCalledOnce();
  });

  it('colours the break in action and offers Skip break', async () => {
    const onSkipBreak = vi.fn();
    const { container } = render(
      <FocusTimer
        {...base}
        phase="break"
        phaseLabel="Break"
        phaseLength={300}
        remaining={200}
        onSkipBreak={onSkipBreak}
      />,
    );
    expect(container.querySelector('[data-tone]')).toHaveAttribute('data-tone', 'action');
    expect(screen.getByRole('status')).toHaveTextContent('Break');
    await userEvent.click(screen.getByRole('button', { name: 'Skip break' }));
    expect(onSkipBreak).toHaveBeenCalledOnce();
  });

  it('moves the focus to the main button when Skip break leaves (WCAG 2.4.3)', async () => {
    const props: FocusTimerProps = { ...base, phase: 'break', phaseLabel: 'Break' };
    const { rerender } = render(<FocusTimer {...props} />);
    const skip = screen.getByRole('button', { name: 'Skip break' });
    skip.focus();
    await userEvent.keyboard('{Enter}');
    rerender(<FocusTimer {...props} phase="focus" phaseLabel="Focus" />);
    expect(screen.getByRole('button', { name: 'Pause' })).toHaveFocus();
  });

  it('says it is paused in words, greys the ring and offers Resume (WCAG 1.4.1)', async () => {
    const onResume = vi.fn();
    const { container } = render(<FocusTimer {...base} paused onResume={onResume} />);
    expect(screen.getByRole('status')).toHaveTextContent('Paused');
    expect(container.querySelector('[data-tone]')).toHaveAttribute('data-tone', 'subtle');
    await userEvent.click(screen.getByRole('button', { name: 'Resume' }));
    expect(onResume).toHaveBeenCalledOnce();
  });

  it('keeps the focus on the main button when Pause becomes Resume (WCAG 2.4.3)', async () => {
    const { rerender } = render(<FocusTimer {...base} />);
    const main = screen.getByRole('button', { name: 'Pause' });
    main.focus();
    rerender(<FocusTimer {...base} paused />);
    expect(screen.getByRole('button', { name: 'Resume' })).toBe(main);
    expect(main).toHaveFocus();
  });

  it('pauses and resumes with Space while the focus is on no control (WCAG 2.1.1)', () => {
    const onPause = vi.fn();
    const onResume = vi.fn();
    const { rerender } = render(<FocusTimer {...base} onPause={onPause} onResume={onResume} />);
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(onPause).toHaveBeenCalledOnce();
    rerender(<FocusTimer {...base} paused onPause={onPause} onResume={onResume} />);
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(onResume).toHaveBeenCalledOnce();
  });

  it('leaves Space to a text field or a button that has the focus (WCAG 2.1.4)', () => {
    const onPause = vi.fn();
    render(
      <>
        <input aria-label="Note" />
        <FocusTimer {...base} onPause={onPause} />
      </>,
    );
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Note' }), { key: ' ' });
    fireEvent.keyDown(screen.getByRole('button', { name: 'Finish' }), { key: ' ' });
    expect(onPause).not.toHaveBeenCalled();
  });

  it('ignores Space when the shortcut is off (WCAG 2.1.4)', () => {
    const onPause = vi.fn();
    render(<FocusTimer {...base} onPause={onPause} spaceShortcut={false} />);
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(onPause).not.toHaveBeenCalled();
  });

  it.each(['md', 'lg', 'xl'] as const)('draws the %s size on the ring and the digits', (size) => {
    const { container } = render(<FocusTimer {...base} size={size} />);
    expect(container.querySelector('[data-size]')).toHaveAttribute('data-size', size);
    expect(container.querySelector('[data-tone]')).toHaveAttribute('data-size', size);
    expect(screen.getByRole('timer')).toHaveAttribute('data-size', size);
  });

  it('formats the digits in the locale', () => {
    render(<FocusTimer {...base} locale="ar-EG" />);
    expect(screen.getByRole('timer')).toHaveTextContent('١٨:٠٥');
  });

  it('keeps every control at least 44 px, its label inside the target, at the smallest size (WCAG 2.5.8)', () => {
    render(<FocusTimer {...base} phase="break" phaseLabel="Break" size="md" />);
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(3);
    for (const button of buttons) {
      expect(button).toHaveClass('min-w-tap');
      expect(button.firstElementChild).toHaveClass('size-tap');
      expect(button).toHaveTextContent(/\S/);
    }
  });
});
