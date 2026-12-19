import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Eye, EyeOff, X } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { IconButton } from '@/components/atoms/icon-button';

describe('IconButton', () => {
  it('renders on the server as a 44 px type="button" named by aria-label', () => {
    const html = renderToStaticMarkup(<IconButton icon={X} aria-label="Close" />);
    expect(html).toContain('type="button"');
    expect(html).toContain('aria-label="Close"');
    expect(html).toContain('size-tap');
  });

  it('hides its icon and calls onClick with the pointer, Enter and Space', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<IconButton icon={X} aria-label="Close" onClick={onClick} />);
    const button = screen.getByRole('button', { name: 'Close' });
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    await user.click(button);
    button.focus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(3);
  });

  it('keeps the field variant without a fill and cross-fades its pressed glyph', () => {
    const { rerender } = render(
      <IconButton variant="field" icon={Eye} pressedIcon={EyeOff} aria-label="Show password" />,
    );
    const button = screen.getByRole('button', { name: 'Show password' });
    expect(button.className).not.toMatch(/bg-(surface|action)/);
    const [rest, pressed] = button.querySelectorAll('svg');
    expect(rest).toHaveClass('opacity-100');
    expect(pressed).toHaveClass('opacity-0');
    rerender(
      <IconButton
        variant="field"
        icon={Eye}
        pressedIcon={EyeOff}
        aria-label="Show password"
        pressed
      />,
    );
    expect(button).toHaveClass('text-fg');
    expect(button.className).not.toMatch(/bg-action/);
    expect(rest).toHaveClass('opacity-0');
    expect(pressed).toHaveClass('opacity-100');
  });

  it('paints the toast variant with the toast action roles and no fill at rest', () => {
    render(<IconButton variant="toast" icon={X} aria-label="Close" />);
    const button = screen.getByRole('button', { name: 'Close' });
    expect(button).toHaveClass('bg-transparent', 'text-toast-action-text');
    expect(button.className).toMatch(/hover:bg-toast-action-subtle/);
    expect(button.className).toMatch(/focus-visible:outline-toast-action-text/);
  });

  it('reports its pressed state as a toggle', () => {
    render(<IconButton icon={Eye} aria-label="Show password" pressed />);
    expect(screen.getByRole('button', { name: 'Show password' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('stays focusable, ignores clicks and says why when disabled', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <IconButton
        icon={X}
        aria-label="Close"
        disabled
        disabledReason="Nothing to close"
        onClick={onClick}
      />,
    );
    const button = screen.getByRole('button', { name: 'Close' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAccessibleDescription('Nothing to close');
    await user.tab();
    expect(button).toHaveFocus();
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('shows a spinner, disables itself and says what runs while loading', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <IconButton
        icon={X}
        aria-label="Close"
        loading
        loadingReason="Closing the session"
        onClick={onClick}
      />,
    );
    const button = screen.getByRole('button', { name: 'Close' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveClass('cursor-progress');
    expect(button.querySelector('.animate-sync')).not.toBeNull();
    expect(button).toHaveAccessibleDescription('Closing the session');
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });
});
