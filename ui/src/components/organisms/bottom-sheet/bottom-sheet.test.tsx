import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  BOTTOM_SHEET_SWIPE_CLOSE,
  BottomSheet,
  type BottomSheetProps,
} from '@/components/organisms/bottom-sheet';

const base: BottomSheetProps = {
  open: true,
  title: 'Log a session',
  closeLabel: 'Close',
  description: 'It is marked as manual.',
  onClose: () => undefined,
  children: <input aria-label="Minutes" />,
  footer: <button type="button">Save</button>,
};

function Harness(props: Pick<Partial<BottomSheetProps>, 'description' | 'onClose'>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <BottomSheet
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

async function openSheet(props: Parameters<typeof Harness>[0] = {}) {
  const user = userEvent.setup();
  render(<Harness {...props} />);
  await user.click(screen.getByRole('button', { name: 'Open' }));
  return { user, dialog: await screen.findByRole('dialog', { name: 'Log a session' }) };
}

describe('BottomSheet', () => {
  it('renders nothing while closed and an inline card on the server', () => {
    expect(renderToStaticMarkup(<BottomSheet {...base} open={false} />)).toBe('');
    const html = renderToStaticMarkup(<BottomSheet {...base} inline="sheet" />);
    expect(html).toContain('role="dialog"');
    expect(html).toContain('data-part="handle"');
    expect(renderToStaticMarkup(<BottomSheet {...base} inline="modal" />)).toContain(
      'data-layout="modal"',
    );
  });

  it('is a named, described modal dialog that takes the focus itself', async () => {
    const { dialog, user } = await openSheet();
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleDescription('It is marked as manual.');
    expect(dialog).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('textbox', { name: 'Minutes' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
  });

  it('has no description without one', async () => {
    const { dialog } = await openSheet({ description: undefined });
    expect(dialog).not.toHaveAttribute('aria-describedby');
  });

  it('closes with Escape and gives the focus back to the control that opened it', async () => {
    const onClose = vi.fn();
    const { user } = await openSheet({ onClose });
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
  });

  it('closes with the X', async () => {
    const onClose = vi.fn();
    const { user } = await openSheet({ onClose });
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('stays open on a click on the scrim', async () => {
    const onClose = vi.fn();
    const { user } = await openSheet({ onClose });
    const scrim = document.querySelector('[data-part="scrim"]');
    expect(scrim).not.toBeNull();
    await user.click(scrim as Element);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('follows a drag of the handle and closes past the threshold', async () => {
    const onClose = vi.fn();
    const { dialog } = await openSheet({ onClose });
    const handle = dialog.querySelector('[data-part="handle"]') as Element;
    fireEvent.pointerDown(handle, { clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 130, pointerId: 1 });
    expect(dialog.style.transform).toBe('translateY(30px)');
    fireEvent.pointerUp(handle, { clientY: 130, pointerId: 1 });
    expect(dialog.style.transform).toBe('');
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(handle, { clientY: 100, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientY: 100 + BOTTOM_SHEET_SWIPE_CLOSE, pointerId: 1 });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('hides the handle from assistive technology and from 768 px', () => {
    render(<BottomSheet {...base} inline="sheet" />);
    const handle = document.querySelector('[data-part="handle"]');
    expect(handle).toHaveAttribute('aria-hidden', 'true');
    render(<BottomSheet {...base} inline="modal" />);
    expect(document.querySelectorAll('[data-part="handle"]')[1]?.className).toContain('hidden');
  });

  it('puts the footer after the scrolling content', () => {
    render(<BottomSheet {...base} inline="sheet" />);
    const body = document.querySelector('[data-part="body"]');
    expect(body?.className).toContain('overflow-y-auto');
    const save = screen.getByRole('button', { name: 'Save' });
    expect(
      (body as Element).compareDocumentPosition(save) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(body).not.toContainElement(save);
  });
});
