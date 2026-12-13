import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from '../src/components/organisms/confirm-dialog';
import { Dialog } from '../src/components/organisms/dialog';
import { ToastRegion } from '../src/components/organisms/toast-region';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Dialog', () => {
  it('opens as an accessible modal and calls onClose from the close action', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Dialog closeLabel="Close" onClose={onClose} open title="Preferences" />);

    const dialog = screen.getByRole('dialog', { name: 'Preferences' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('heading', { name: 'Preferences' })).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('calls onClose for the native cancel event', () => {
    const onClose = vi.fn();
    render(<Dialog closeLabel="Close" onClose={onClose} open title="Preferences" />);
    fireEvent(screen.getByRole('dialog', { name: 'Preferences' }), new Event('cancel'));
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe('ConfirmDialog', () => {
  it('exposes an alert dialog and focuses the cancel action first', () => {
    render(
      <ConfirmDialog
        cancelLabel="Cancel"
        closeLabel="Close"
        confirmLabel="Delete"
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
        open
        title="Delete item?"
      />,
    );

    expect(screen.getByRole('alertdialog', { name: 'Delete item?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });
});

describe('ToastRegion', () => {
  it('announces errors assertively and keeps the action available', () => {
    const onAction = vi.fn();
    const onDismiss = vi.fn();
    render(
      <ToastRegion
        action={{ label: 'Retry', onAction }}
        message="Could not save"
        onDismiss={onDismiss}
        tone="error"
      />,
    );

    expect(screen.getByRole('alert')).toHaveAttribute('aria-live', 'assertive');
    expect(screen.getByRole('alert')).toHaveTextContent('Could not save');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onAction).toHaveBeenCalledOnce();
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('pauses auto-dismiss during pointer interaction and resumes afterward', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(<ToastRegion message="Saved" onDismiss={onDismiss} durationMs={1000} />);
    const toast = document.querySelector('.mk-toast-region');
    expect(toast).not.toBeNull();

    act(() => vi.advanceTimersByTime(500));
    fireEvent.mouseEnter(toast!);
    act(() => vi.advanceTimersByTime(2000));
    expect(onDismiss).not.toHaveBeenCalled();

    fireEvent.mouseLeave(toast!);
    act(() => vi.advanceTimersByTime(1000));
    expect(onDismiss).toHaveBeenCalledOnce();
  });
});
