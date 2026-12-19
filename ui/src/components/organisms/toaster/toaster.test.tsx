import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Toaster, dismissToast, toast } from '@/components/organisms/toaster';

afterEach(() => {
  act(() => dismissToast());
  vi.useRealTimers();
});

describe('Toaster', () => {
  it('renders an empty polite live region on the server', () => {
    const html = renderToStaticMarkup(<Toaster label="Notifications" />);
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('aria-label="Notifications"');
  });

  it('shows a raised toast inside the named live region', () => {
    render(<Toaster label="Notifications" />);
    act(() => toast('Verification email sent', { tone: 'info' }));
    const region = screen.getByRole('region', { name: 'Notifications' });
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toHaveTextContent('Verification email sent');
    expect(region.firstElementChild).toHaveAttribute('data-tone', 'info');
  });

  it('shows one toast at a time: a new one replaces the current', () => {
    render(<Toaster label="Notifications" />);
    act(() => toast('Habit saved'));
    act(() => toast('Session logged'));
    const region = screen.getByRole('region');
    expect(region.children).toHaveLength(1);
    expect(region).toHaveTextContent('Session logged');
  });

  it('removes the toast once it has dwelt and faded out', () => {
    vi.useFakeTimers();
    render(<Toaster label="Notifications" />);
    act(() => toast('Habit saved'));
    act(() => vi.advanceTimersByTime(3200));
    act(() => vi.advanceTimersByTime(200));
    expect(screen.getByRole('region')).toBeEmptyDOMElement();
  });

  it('passes Undo and close to the toast', async () => {
    const user = userEvent.setup();
    const onUndo = vi.fn();
    render(<Toaster label="Notifications" dismissLabel="Close" />);
    act(() => toast('Habit archived', { undoLabel: 'Undo', onUndo }));
    await user.tab();
    expect(screen.getByRole('button', { name: 'Undo' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onUndo).toHaveBeenCalledOnce();
  });

  it('dismisses the toast on screen at once', () => {
    render(<Toaster label="Notifications" />);
    act(() => toast('Habit saved'));
    act(() => dismissToast());
    expect(screen.getByRole('region')).toBeEmptyDOMElement();
  });

  it('sits at the edge, above the bottom nav or above the mini timer on a phone', () => {
    const { rerender } = render(<Toaster label="Notifications" />);
    // On a phone it spans the screen less 12 px on each side, so the toast wraps instead of overflowing.
    expect(screen.getByRole('region')).toHaveClass('fixed', 'inset-x-3', 'bottom-3', 'md:right-6');
    rerender(<Toaster label="Notifications" placement="bottomNav" />);
    expect(screen.getByRole('region').className).toContain('--mk-size-bottom-nav');
    rerender(<Toaster label="Notifications" placement="miniTimer" />);
    expect(screen.getByRole('region').className).toContain('--mk-size-mini-timer');
  });

  it('loops its own preview toast and ignores the shared one', () => {
    vi.useFakeTimers();
    render(<Toaster label="Notifications" preview={{ message: 'Habit saved' }} />);
    act(() => toast('Something else'));
    const region = screen.getByRole('region');
    expect(region).toHaveClass('absolute');
    expect(region).not.toHaveClass('fixed');
    expect(region).toHaveTextContent('Habit saved');
    act(() => vi.advanceTimersByTime(3400));
    expect(region).toHaveTextContent('Habit saved');
  });
});
