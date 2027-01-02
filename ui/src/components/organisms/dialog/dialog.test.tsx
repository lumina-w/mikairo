import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Archive, Check, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Dialog, type DialogAction, type DialogProps } from '@/components/organisms/dialog';

const cancel: DialogAction = { variant: 'ghost', label: 'Cancel', onSelect: () => undefined };
const save: DialogAction = {
  variant: 'primary',
  icon: Check,
  label: 'Close now',
  onSelect: () => undefined,
};

const base: DialogProps = {
  open: true,
  title: 'Close Read 12 books',
  closeLabel: 'Close',
  description: 'Closing now settles it with the readings so far.',
  onClose: () => undefined,
  children: <input aria-label="Note" />,
  actions: [save, cancel],
};

function Harness(props: Partial<DialogProps>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <Dialog
        {...base}
        {...props}
        open={open}
        onClose={() => {
          props.onClose?.();
          setOpen(false);
        }}
      />
    </>
  );
}

async function openDialog(props: Partial<DialogProps> = {}) {
  const user = userEvent.setup();
  render(<Harness {...props} />);
  await user.click(screen.getByRole('button', { name: 'Open' }));
  return { user, dialog: await screen.findByRole('dialog', { name: 'Close Read 12 books' }) };
}

describe('Dialog', () => {
  it('renders nothing while closed and an inline card on the server', () => {
    expect(renderToStaticMarkup(<Dialog {...base} open={false} />)).toBe('');
    const html = renderToStaticMarkup(<Dialog {...base} inline />);
    expect(html).toContain('role="dialog"');
    expect(html).toContain('data-size="md"');
  });

  it('is a named, described modal dialog that takes the focus, then Tab goes in reading order (WCAG 1.3.1, 1.3.2, 2.4.3)', async () => {
    const { dialog, user } = await openDialog();
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleDescription('Closing now settles it with the readings so far.');
    expect(dialog).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('textbox', { name: 'Note' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Close now' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
  });

  it('has no description without one', async () => {
    const { dialog } = await openDialog({ description: undefined });
    expect(dialog).not.toHaveAttribute('aria-describedby');
  });

  it('closes with Escape and gives the focus back to the control that opened it (WCAG 2.1.2, 2.4.3)', async () => {
    const onClose = vi.fn();
    const { user } = await openDialog({ onClose });
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
  });

  it('closes with the X and stays open on a click on the scrim', async () => {
    const onClose = vi.fn();
    const { user } = await openDialog({ onClose });
    const scrim = document.querySelector('[data-part="scrim"]');
    expect(scrim).not.toBeNull();
    await user.click(scrim as Element);
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('runs each action', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const onCancel = vi.fn();
    render(
      <Dialog
        {...base}
        actions={[
          { ...save, onSelect: onSave },
          { ...cancel, onSelect: onCancel },
        ]}
      />,
    );
    await user.click(await screen.findByRole('button', { name: 'Close now' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onSave).toHaveBeenCalledOnce();
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('puts two actions on one row with the main action last', () => {
    render(<Dialog {...base} inline />);
    const footer = document.querySelector('[data-part="footer"]');
    expect(footer).toHaveAttribute('data-layout', 'row');
    expect(footer).toHaveClass('flex', '*:flex-[1_1_0]');
    expect(footer).not.toHaveClass('flex-col');
    expect(footer?.firstElementChild).toHaveTextContent('Cancel');
    expect(footer?.lastElementChild).toHaveTextContent('Close now');
  });

  it('stacks three actions with the main action on top', () => {
    const archive: DialogAction = {
      variant: 'secondary',
      icon: Archive,
      label: 'Archive instead',
      onSelect: () => undefined,
    };
    const remove: DialogAction = {
      variant: 'danger',
      icon: Trash2,
      label: 'Delete',
      onSelect: () => undefined,
    };
    render(<Dialog {...base} inline actions={[remove, archive, cancel]} />);
    const footer = document.querySelector('[data-part="footer"]');
    expect(footer).toHaveAttribute('data-layout', 'stacked');
    expect(footer).toHaveClass('flex-col');
    expect(
      Array.from(footer?.querySelectorAll('button') ?? [], (button) => button.textContent),
    ).toEqual(['Delete', 'Archive instead', 'Cancel']);
  });

  it('fills the row with one action and has no footer without actions', () => {
    const { unmount } = render(<Dialog {...base} inline actions={[save]} />);
    expect(document.querySelectorAll('[data-part="footer"] button')).toHaveLength(1);
    unmount();
    render(<Dialog {...base} inline actions={undefined} />);
    expect(document.querySelector('[data-part="footer"]')).toBeNull();
  });

  it('puts the footer after the scrolling content', () => {
    render(<Dialog {...base} inline />);
    const body = document.querySelector('[data-part="body"]');
    expect(body?.className).toContain('overflow-y-auto');
    const save = screen.getByRole('button', { name: 'Close now' });
    expect(
      (body as Element).compareDocumentPosition(save) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(body).not.toContainElement(save);
  });

  it.each([
    ['sm', 'max-w-(--mk-size-dialog-sm)'],
    ['md', 'max-w-(--mk-size-dialog-md)'],
    ['lg', 'max-w-(--mk-size-dialog-lg)'],
    ['2xl', 'max-w-(--mk-size-popover-wide)'],
  ] as const)('caps the %s card with %s', (size, width) => {
    render(<Dialog {...base} inline size={size} />);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('data-size', size);
    expect(dialog).toHaveClass(width);
  });

  it.each(['h1', 'h2', 'h3'] as const)('renders the title as an %s', (level) => {
    render(<Dialog {...base} inline headingLevel={level} />);
    const heading = screen.getByRole('heading', { name: 'Close Read 12 books' });
    expect(heading.tagName).toBe(level.toUpperCase());
  });

  it('defaults the title to an h2', () => {
    render(<Dialog {...base} inline />);
    expect(
      screen.getByRole('heading', { level: 2, name: 'Close Read 12 books' }),
    ).toBeInTheDocument();
  });

  it('blocks the other actions, the X and Escape while an action is loading, with its reason (WCAG 4.1.2)', async () => {
    const onClose = vi.fn();
    const onCancel = vi.fn();
    const { user } = await openDialog({
      onClose,
      actions: [
        { ...save, loadingReason: 'Closing the goal' },
        { ...cancel, onSelect: onCancel },
      ],
    });
    expect(screen.getByRole('button', { name: 'Close now' })).toHaveAttribute('aria-busy', 'true');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await user.keyboard('{Escape}');
    expect(onCancel).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveAccessibleDescription(
      'Closing the goal',
    );
  });

  it('blocks every action too while the product sets closeDisabledReason', async () => {
    const onSave = vi.fn();
    const { user } = await openDialog({
      actions: [{ ...save, onSelect: onSave }, cancel],
      closeDisabledReason: 'Saving the goal',
    });
    const move = screen.getByRole('button', { name: 'Close now' });
    expect(move).toHaveAttribute('aria-disabled', 'true');
    expect(move).toHaveAccessibleDescription('Saving the goal');
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveAttribute('aria-disabled', 'true');
    await user.click(move);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('keeps a border under forced colors and 44 px targets (WCAG 1.4.11, 2.5.8)', async () => {
    const { dialog } = await openDialog();
    expect(dialog).toHaveClass('forced-colors:border', 'forced-colors:border-[CanvasText]');
    expect(screen.getByRole('button', { name: 'Close' })).toHaveClass('size-tap');
    expect(screen.getByRole('button', { name: 'Close now' })).toHaveClass('h-control-md');
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveClass('h-control-md');
  });

  it('blocks the X and Escape while the product sets closeDisabledReason', async () => {
    const onClose = vi.fn();
    const { user } = await openDialog({
      onClose,
      actions: undefined,
      closeDisabledReason: 'Saving the goal',
    });
    const close = screen.getByRole('button', { name: 'Close' });
    expect(close).toHaveAttribute('aria-disabled', 'true');
    await user.click(close);
    await user.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('wraps two labels too long for one row, the main action on top, instead of spilling past the card', () => {
    render(
      <Dialog
        {...base}
        inline
        size="sm"
        actions={[
          { ...save, label: 'See it in the Archive' },
          { ...cancel, label: 'Keep it where it is' },
        ]}
      />,
    );
    const footer = document.querySelector('[data-part="footer"]');
    // Each action is at least as wide as its label, so a row that cannot hold both wraps.
    expect(footer).toHaveClass('flex-wrap-reverse', '*:min-w-fit');
    expect(footer).not.toHaveClass('*:flex-1');
    // Wrapped in reverse, the main action, last in the DOM, lands on the top line.
    expect(footer?.lastElementChild).toHaveTextContent('See it in the Archive');
  });

  it('takes the focus on a content that scrolls with no control inside (WCAG 2.1.1)', () => {
    const height = vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(500);
    const { rerender } = render(
      <Dialog {...base}>
        <p>Text</p>
      </Dialog>,
    );
    const body = document.querySelector('[data-part="body"]');
    expect(body).toHaveAttribute('tabindex', '0');
    rerender(
      <Dialog {...base}>
        <button type="button">Reach me</button>
      </Dialog>,
    );
    expect(body).not.toHaveAttribute('tabindex');
    height.mockRestore();
  });

  it('is the container its pairs of fields measure', async () => {
    const { dialog } = await openDialog();
    expect(dialog).toHaveClass('@container');
  });

  it('rises from the bottom edge on a phone and is centred from 768 px', async () => {
    const { dialog } = await openDialog();
    expect(dialog).toHaveClass('inset-x-0', 'bottom-0', 'rounded-t-sheet', 'animate-sheet-in');
    expect(dialog).toHaveClass('md:top-1/2', 'md:left-1/2', 'md:rounded-sheet');
    expect(dialog).toHaveClass('md:max-w-(--mk-size-dialog-md)', 'md:animate-dialog-in');
    expect(dialog.querySelector('[data-part="handle"]')).toHaveClass('md:hidden');
  });

  it('closes with a swipe down on the handle, which the X replaces (WCAG 2.5.1, 2.5.7)', async () => {
    const onClose = vi.fn();
    const { dialog } = await openDialog({ onClose });
    const handle = dialog.querySelector('[data-part="handle"]') as Element;
    fireEvent.pointerDown(handle, { clientY: 100, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientY: 130, pointerId: 1 });
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    fireEvent.pointerDown(handle, { clientY: 100, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientY: 200, pointerId: 1 });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('ignores the swipe while closing is blocked', async () => {
    const onClose = vi.fn();
    const { dialog } = await openDialog({ onClose, closeDisabledReason: 'Saving the goal' });
    const handle = dialog.querySelector('[data-part="handle"]') as Element;
    fireEvent.pointerDown(handle, { clientY: 100, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientY: 200, pointerId: 1 });
    expect(onClose).not.toHaveBeenCalled();
  });
});
