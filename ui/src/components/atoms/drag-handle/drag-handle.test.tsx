import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DragHandle } from '@/components/atoms/drag-handle';

const base = {
  'aria-label': 'Move Buy running shoes',
  instructions: 'Use the up and down arrow keys to move it',
};

describe('DragHandle', () => {
  it('is a 44 px button named by its label and described by its instructions', () => {
    render(<DragHandle {...base} onMove={() => {}} />);
    const handle = screen.getByRole('button', { name: 'Move Buy running shoes' });
    expect(handle).toHaveAccessibleDescription('Use the up and down arrow keys to move it');
    expect(handle).toHaveAttribute('type', 'button');
    expect(handle.className).toContain('size-tap');
    expect(handle.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('reports a move up or down with the arrow keys', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    render(<DragHandle {...base} onMove={onMove} />);
    await user.tab();
    await user.keyboard('{ArrowUp}');
    expect(onMove).toHaveBeenLastCalledWith('up');
    await user.keyboard('{ArrowDown}');
    expect(onMove).toHaveBeenLastCalledWith('down');
    await user.keyboard('{ArrowLeft}{Enter}');
    expect(onMove).toHaveBeenCalledTimes(2);
  });

  it('starts a drag on pointer down and stops the page from scrolling under touch', () => {
    const onPointerDown = vi.fn();
    render(<DragHandle {...base} onMove={() => {}} onPointerDown={onPointerDown} />);
    const handle = screen.getByRole('button');
    fireEvent.pointerDown(handle);
    expect(onPointerDown).toHaveBeenCalledTimes(1);
    for (const name of ['touch-none', 'cursor-grab', 'active:cursor-grabbing'])
      expect(handle.className).toContain(name);
  });

  it('stays focusable, ignores the keys and the pointer, and says why when disabled', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    const onPointerDown = vi.fn();
    render(
      <DragHandle
        {...base}
        disabled
        disabledReason="Connect to the internet to reorder"
        onMove={onMove}
        onPointerDown={onPointerDown}
      />,
    );
    const handle = screen.getByRole('button');
    expect(handle).toHaveAttribute('aria-disabled', 'true');
    expect(handle).toHaveAccessibleDescription(
      'Use the up and down arrow keys to move it Connect to the internet to reorder',
    );
    await user.tab();
    expect(handle).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    fireEvent.pointerDown(handle);
    expect(onMove).not.toHaveBeenCalled();
    expect(onPointerDown).not.toHaveBeenCalled();
    expect(handle.className).not.toContain('cursor-grab');
  });

  it('requires its reason when disabled', () => {
    // @ts-expect-error A disabled handle must say why.
    render(<DragHandle {...base} disabled onMove={() => {}} />);
  });
});
