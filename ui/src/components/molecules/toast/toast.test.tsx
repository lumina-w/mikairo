import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toast, type ToastTone } from '@/components/molecules/toast';

const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

describe('Toast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders on the server with its message and no role of its own', () => {
    const html = renderToStaticMarkup(<Toast>Habit saved</Toast>);
    expect(html).toContain('Habit saved');
    expect(html).not.toContain('role=');
  });

  it('keeps the fixed bounds: 288 to 360 px wide, at least 48 px high, aligned to the first line', () => {
    render(<Toast>Habit saved</Toast>);
    expect(screen.getByText('Habit saved').parentElement).toHaveClass(
      'w-fit',
      'min-w-(--mk-size-toast-min)',
      'max-w-(--mk-size-dialog-sm)',
      'min-h-12',
      'items-start',
    );
  });

  it('leads every tone with its own hidden icon', () => {
    const icons = (['success', 'info'] as ToastTone[]).map((tone) => {
      const { container, unmount } = render(<Toast tone={tone}>Message</Toast>);
      const icon = container.querySelector('svg[aria-hidden="true"]');
      expect(icon).not.toBeNull();
      const name = icon?.getAttribute('class') ?? '';
      unmount();
      return name.split(' ').find((part) => part.startsWith('lucide-') && part !== 'lucide-icon');
    });
    expect(new Set(icons).size).toBe(2);
  });

  it('carries no button unless the product asks for Undo or close', () => {
    render(<Toast>Habit saved</Toast>);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('undoes, then leaves and calls onDismiss', async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    const onUndo = vi.fn();
    const onDismiss = vi.fn();
    render(
      <Toast undoLabel="Undo" onUndo={onUndo} onDismiss={onDismiss}>
        Habit archived
      </Toast>,
    );
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onUndo).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(onDismiss).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Habit archived')).toBeNull();
  });

  it('closes from the named close button', async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(
      <Toast dismissLabel="Close" onDismiss={onDismiss}>
        Your calendar is syncing
      </Toast>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await user.keyboard('{Enter}');
    await vi.waitFor(() => expect(onDismiss).toHaveBeenCalledTimes(1));
  });

  it('hands the focus to the next control when its close button leaves', async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    render(
      <>
        <Toast dismissLabel="Close">Your calendar is syncing</Toast>
        <button type="button">Open week</button>
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await vi.waitFor(() => expect(screen.queryByText('Your calendar is syncing')).toBeNull());
    expect(screen.getByRole('button', { name: 'Open week' })).toHaveFocus();
  });

  it('hands the focus to the control before it when its close button leaves', async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Save</button>
        <Toast dismissLabel="Close">Your calendar is syncing</Toast>
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await vi.waitFor(() => expect(screen.queryByText('Your calendar is syncing')).toBeNull());
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
  });

  it('dwells 3.2 s, fades out, then calls onDismiss and renders nothing', () => {
    const onDismiss = vi.fn();
    render(<Toast onDismiss={onDismiss}>Habit saved</Toast>);
    advance(3199);
    expect(screen.getByText('Habit saved').parentElement).not.toHaveClass('opacity-0');
    advance(1);
    // Under reduced motion the exit keeps only the fade.
    expect(screen.getByText('Habit saved').parentElement).toHaveClass(
      'opacity-0',
      'motion-reduce:translate-y-0',
    );
    expect(onDismiss).not.toHaveBeenCalled();
    advance(200);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Habit saved')).toBeNull();
  });

  it('pauses while hovered and resumes with the time it had left', () => {
    const onDismiss = vi.fn();
    render(<Toast onDismiss={onDismiss}>Habit saved</Toast>);
    const toast = screen.getByText('Habit saved').parentElement as HTMLElement;
    advance(2000);
    fireEvent.mouseEnter(toast);
    expect(toast).toHaveAttribute('data-paused', 'true');
    advance(10_000);
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.mouseLeave(toast);
    advance(1199);
    expect(toast).not.toHaveClass('opacity-0');
    advance(1);
    advance(200);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('pauses while the focus is inside it', () => {
    const onDismiss = vi.fn();
    render(<Toast onDismiss={onDismiss}>Habit saved</Toast>);
    const toast = screen.getByText('Habit saved').parentElement as HTMLElement;
    fireEvent.focusIn(toast);
    advance(10_000);
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.focusOut(toast);
    advance(3200);
    advance(200);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('reads the dwell from the timing token', () => {
    const onDismiss = vi.fn();
    render(
      <Toast onDismiss={onDismiss} style={{ '--mk-timing-toast-dwell': '1000ms' } as never}>
        Habit saved
      </Toast>,
    );
    advance(1000);
    advance(200);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('passes through the handlers the product sets', () => {
    const onMouseEnter = vi.fn();
    const onFocus = vi.fn();
    render(
      <Toast onMouseEnter={onMouseEnter} onFocus={onFocus}>
        Habit saved
      </Toast>,
    );
    const toast = screen.getByText('Habit saved').parentElement as HTMLElement;
    fireEvent.mouseEnter(toast);
    fireEvent.focusIn(toast);
    expect(onMouseEnter).toHaveBeenCalledTimes(1);
    expect(onFocus).toHaveBeenCalledTimes(1);
  });
});
