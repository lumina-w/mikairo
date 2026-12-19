import { render, screen } from '@testing-library/react';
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

  it('is a named and described alert dialog that starts on the cancel action', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    const dialog = await screen.findByRole('alertdialog', {
      name: 'Your account is scheduled for deletion',
    });
    expect(dialog).toHaveAccessibleDescription('It will be deleted on 2 January 2027.');
    expect(screen.getByRole('button', { name: 'Keep deletion' })).toHaveFocus();
  });

  it('keeps the focus inside and returns it to the trigger after Escape', async () => {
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

  it('confirms through its action and cancels through its action and its X', async () => {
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

  it('always puts two actions on one row in equal widths, cancel first', async () => {
    render(<ConfirmDialog {...base} />);
    const keep = await screen.findByRole('button', { name: 'Keep deletion' });
    expect(keep.parentElement).toHaveClass('flex', '*:flex-1');
    expect(keep.parentElement).not.toHaveClass('flex-col', 'flex-wrap');
    expect(keep.nextElementSibling).toHaveTextContent('Cancel deletion');
  });

  it('blocks every action and Escape while loading', async () => {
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

  it('paints the destructive tone and stacks three actions with confirm on top', async () => {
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
});
