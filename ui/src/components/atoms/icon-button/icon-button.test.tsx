import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Eye, X } from 'lucide-react';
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

  it('hides its icon and calls onClick with the pointer and the keyboard', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<IconButton icon={X} aria-label="Close" onClick={onClick} />);
    const button = screen.getByRole('button', { name: 'Close' });
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    await user.click(button);
    button.focus();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(2);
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
});
