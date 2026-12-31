import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Archive, Trash2, TriangleAlert, UserRoundCheck } from 'lucide-react';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmDialog, type ConfirmDialogProps } from '@/components/organisms/confirm-dialog';

const base: ConfirmDialogProps = {
  open: true,
  title: 'Your account is scheduled for deletion',
  children: 'It will be deleted on 2 January 2027.',
  confirmLabel: 'Cancel deletion',
  confirmIcon: UserRoundCheck,
  cancelLabel: 'Keep deletion',
  closeLabel: 'Close',
  icon: TriangleAlert,
  onCancel: () => undefined,
  onConfirm: () => undefined,
};

function Harness(props: Partial<ConfirmDialogProps>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <ConfirmDialog
        {...base}
        {...props}
        open={open}
        onCancel={() => {
          props.onCancel?.();
          setOpen(false);
        }}
      />
    </>
  );
}

describe('ConfirmDialog', () => {
  it('renders nothing while closed and an inline card on the server', () => {
    expect(renderToStaticMarkup(<ConfirmDialog {...base} open={false} />)).toBe('');
    const html = renderToStaticMarkup(<ConfirmDialog {...base} inline />);
    expect(html).toContain('role="alertdialog"');
    expect(html).toContain('Keep deletion');
  });

  it('is a named and described alert dialog that starts on the cancel action (WCAG 1.3.1, 2.4.3)', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    const dialog = await screen.findByRole('alertdialog', {
      name: 'Your account is scheduled for deletion',
    });
    expect(dialog).toHaveAccessibleDescription('It will be deleted on 2 January 2027.');
    expect(screen.getByRole('button', { name: 'Keep deletion' })).toHaveFocus();
  });

  it('keeps the focus inside and returns it to the trigger after Escape (WCAG 2.1.2, 2.4.3)', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    render(<Harness onCancel={onCancel} />);
    const trigger = screen.getByRole('button', { name: 'Open' });
    await user.click(trigger);
    await screen.findByRole('alertdialog');
    await user.tab();
    expect(screen.getByRole('button', { name: 'Cancel deletion' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Keep deletion' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledOnce();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('changes data only through its named confirm action, and cancels through its action and its X (WCAG 3.3.4, 4.1.2)', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<ConfirmDialog {...base} onConfirm={onConfirm} onCancel={onCancel} />);
    await user.click(await screen.findByRole('button', { name: 'Cancel deletion' }));
    expect(onConfirm).toHaveBeenCalledOnce();
    await user.click(screen.getByRole('button', { name: 'Keep deletion' }));
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it('puts two actions on one row in equal widths, cancel first (WCAG 1.3.2)', async () => {
    render(<ConfirmDialog {...base} />);
    const keep = await screen.findByRole('button', { name: 'Keep deletion' });
    expect(keep.parentElement).toHaveClass('flex', '*:flex-[1_1_0]');
    expect(keep.parentElement).not.toHaveClass('flex-col');
    expect(keep.nextElementSibling).toHaveTextContent('Cancel deletion');
  });

  it('wraps two labels too long for one row, confirm on top, instead of spilling past the card (WCAG 1.4.10)', async () => {
    render(
      <ConfirmDialog {...base} confirmLabel="Keep my deletion" cancelLabel="Cancel the deletion" />,
    );
    const footer = (await screen.findByRole('button', { name: 'Keep my deletion' })).parentElement;
    // Each action is at least as wide as its label, so a row that cannot hold both wraps.
    expect(footer).toHaveClass('flex-wrap-reverse', '*:min-w-fit');
    expect(footer).not.toHaveClass('*:flex-1');
    // Wrapped in reverse, confirm, last in the DOM, lands on the top line.
    expect(footer?.lastElementChild).toHaveTextContent('Keep my deletion');
  });

  it('blocks every action and Escape while loading, with a busy confirm (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <ConfirmDialog
        {...base}
        loading
        loadingReason="Cancelling the deletion"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    const confirm = await screen.findByRole('button', { name: 'Cancel deletion' });
    expect(confirm).toHaveAttribute('aria-busy', 'true');
    await user.click(confirm);
    await user.click(screen.getByRole('button', { name: 'Keep deletion' }));
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await user.keyboard('{Escape}');
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('paints the destructive tone and stacks three actions with confirm on top (WCAG 1.3.2)', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      <ConfirmDialog
        {...base}
        tone="destructive"
        icon={Trash2}
        confirmLabel="Delete habit"
        confirmIcon={Trash2}
        cancelLabel="Cancel"
        alternative={{ label: 'Archive instead', icon: Archive, onSelect }}
      />,
    );
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveAttribute('data-tone', 'destructive');
    const actions = screen.getAllByRole('button').filter((button) => button.textContent);
    expect(actions.map((button) => button.textContent)).toEqual([
      'Delete habit',
      'Archive instead',
      'Cancel',
    ]);
    expect(actions[0]).toHaveClass('bg-danger-strong');
    expect(actions[0]?.parentElement).toHaveClass('flex-col');
    await user.click(screen.getByRole('button', { name: 'Archive instead' }));
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it('keeps the card apart under forced colors with a CanvasText border (WCAG 1.4.11)', () => {
    render(<ConfirmDialog {...base} inline />);
    expect(screen.getByRole('alertdialog')).toHaveClass(
      'forced-colors:border',
      'forced-colors:border-[CanvasText]',
    );
  });

  it('rises from the bottom edge on a phone and is centred from 768 px', () => {
    render(<ConfirmDialog {...base} />);
    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toHaveClass('inset-x-0', 'bottom-0', 'rounded-t-sheet', 'animate-sheet-in');
    expect(dialog).toHaveClass('md:top-1/2', 'md:max-w-(--mk-size-dialog-sm)', 'md:rounded-sheet');
  });

  it('cancels with a swipe down on the handle, which the X replaces, unless it is loading (WCAG 2.5.1, 2.5.7)', () => {
    const onCancel = vi.fn();
    const { rerender } = render(
      <ConfirmDialog {...base} onCancel={onCancel} loading loadingReason="Cancelling" />,
    );
    const dialog = screen.getByRole('alertdialog');
    const handle = dialog.querySelector('[data-part="handle"]') as Element;
    const swipe = (distance: number) => {
      fireEvent.pointerDown(handle, { clientY: 100, pointerId: 1 });
      fireEvent.pointerUp(handle, { clientY: 100 + distance, pointerId: 1 });
    };
    swipe(100);
    expect(onCancel).not.toHaveBeenCalled();
    rerender(<ConfirmDialog {...base} onCancel={onCancel} />);
    swipe(30);
    expect(onCancel).not.toHaveBeenCalled();
    swipe(100);
    expect(onCancel).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });
});
