import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { StopwatchPanel, type StopwatchPanelProps } from '@/components/organisms/stopwatch-panel';

const base: StopwatchPanelProps = {
  habit: 'Read',
  status: 'idle',
  elapsed: 0,
  elapsedLabel: '0 seconds',
  locale: 'en-US',
  startLabel: 'Start',
  pauseLabel: 'Pause',
  resumeLabel: 'Resume',
  stopLabel: 'Stop',
  discardLabel: 'Discard',
  pausedLabel: 'Paused',
  onStart: () => undefined,
  onPause: () => undefined,
  onResume: () => undefined,
  onStop: () => undefined,
  onDiscard: () => undefined,
};

describe('StopwatchPanel', () => {
  it('names the habit and shows the time as a timer that does not announce itself (WCAG 1.3.1, 2.2.2)', () => {
    render(
      <StopwatchPanel
        {...base}
        status="running"
        elapsed={725}
        elapsedLabel="12 minutes 5 seconds"
      />,
    );
    expect(screen.getByRole('heading', { name: 'Read', level: 2 })).toBeInTheDocument();
    const timer = screen.getByRole('timer');
    expect(timer).toHaveTextContent('12 minutes 5 seconds');
    expect(timer).not.toHaveAttribute('aria-live', 'polite');
  });

  it('says where the habit belongs, and nothing without it', () => {
    const { rerender } = render(<StopwatchPanel {...base} />);
    expect(screen.queryByText('Mind · Learning · Books')).toBeNull();
    rerender(
      <StopwatchPanel {...base} category={{ color: 'teal', path: 'Mind · Learning · Books' }} />,
    );
    expect(screen.getByText('Mind · Learning · Books')).toBeInTheDocument();
  });

  it('offers only Start before the run', async () => {
    const onStart = vi.fn();
    render(<StopwatchPanel {...base} onStart={onStart} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(onStart).toHaveBeenCalledOnce();
  });

  it('offers Pause, Stop and Discard while running', async () => {
    const onPause = vi.fn();
    const onStop = vi.fn();
    const onDiscard = vi.fn();
    render(
      <StopwatchPanel
        {...base}
        status="running"
        onPause={onPause}
        onStop={onStop}
        onDiscard={onDiscard}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Pause' }));
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
    await userEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(onPause).toHaveBeenCalledOnce();
    expect(onStop).toHaveBeenCalledOnce();
    expect(onDiscard).toHaveBeenCalledOnce();
  });

  it('says it is paused and offers Resume (WCAG 1.4.1)', async () => {
    const onResume = vi.fn();
    render(<StopwatchPanel {...base} status="paused" onResume={onResume} />);
    expect(screen.getByText('Paused')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Resume' }));
    expect(onResume).toHaveBeenCalledOnce();
  });

  it('keeps the focus in place when Start becomes Pause and Pause becomes Resume (WCAG 2.4.3)', async () => {
    const { rerender } = render(<StopwatchPanel {...base} />);
    await userEvent.tab();
    const main = screen.getByRole('button', { name: 'Start' });
    expect(main).toHaveFocus();
    rerender(<StopwatchPanel {...base} status="running" />);
    expect(screen.getByRole('button', { name: 'Pause' })).toBe(main);
    expect(main).toHaveFocus();
    rerender(<StopwatchPanel {...base} status="paused" />);
    expect(screen.getByRole('button', { name: 'Resume' })).toHaveFocus();
  });

  it('keeps a blocked Start focusable and says why in its description (WCAG 4.1.2)', async () => {
    const onStart = vi.fn();
    render(
      <StopwatchPanel
        {...base}
        onStart={onStart}
        startDisabled
        startDisabledReason="Another stopwatch is running"
      />,
    );
    const start = screen.getByRole('button', { name: 'Start' });
    expect(start).toHaveAttribute('aria-disabled', 'true');
    expect(start).toHaveAccessibleDescription('Another stopwatch is running');
    await userEvent.click(start);
    expect(onStart).not.toHaveBeenCalled();
  });

  it('shows the progress of the habit today (WCAG 1.3.1, 4.1.2)', () => {
    render(
      <StopwatchPanel
        {...base}
        progress={{ label: 'Read today', value: 20, max: 30, valueText: '20 of 30 minutes' }}
      />,
    );
    const bar = screen.getByRole('progressbar', { name: 'Read today' });
    expect(bar).toHaveAttribute('aria-valuetext', '20 of 30 minutes');
  });

  it('shows the figure of the progress under the bar, read only once (WCAG 1.3.1)', () => {
    const progress = { label: 'Read today', value: 20, max: 30, valueText: '20 of 30 minutes' };
    const { rerender } = render(<StopwatchPanel {...base} progress={progress} />);
    const figure = screen.getByText('20 of 30 minutes');
    expect(figure).toBeVisible();
    expect(figure).toHaveAttribute('aria-hidden', 'true');
    rerender(<StopwatchPanel {...base} />);
    expect(screen.queryByText('20 of 30 minutes')).toBeNull();
  });

  it('pauses, stops and discards from the keyboard (WCAG 2.1.1)', async () => {
    const onPause = vi.fn();
    const onStop = vi.fn();
    const onDiscard = vi.fn();
    render(
      <StopwatchPanel
        {...base}
        status="running"
        onPause={onPause}
        onStop={onStop}
        onDiscard={onDiscard}
      />,
    );
    screen.getByRole('button', { name: 'Pause' }).focus();
    await userEvent.keyboard('{Enter}');
    screen.getByRole('button', { name: 'Stop' }).focus();
    await userEvent.keyboard(' ');
    screen.getByRole('button', { name: 'Discard' }).focus();
    await userEvent.keyboard('{Enter}');
    expect(onPause).toHaveBeenCalledOnce();
    expect(onStop).toHaveBeenCalledOnce();
    expect(onDiscard).toHaveBeenCalledOnce();
  });
});
