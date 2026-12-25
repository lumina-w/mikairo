import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Eye, EyeOff, X } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { IconButton } from '@/components/atoms/icon-button';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

describe('IconButton', () => {
  it('renders on the server as a 44 px type="button" named by aria-label (WCAG 2.5.8)', () => {
    const html = renderToStaticMarkup(<IconButton icon={X} aria-label="Close" />);
    expect(html).toContain('type="button"');
    expect(html).toContain('aria-label="Close"');
    expect(html).toContain('size-tap');
  });

  it('hides its icon and calls onClick with the pointer, Enter and Space (WCAG 1.1.1, 2.1.1)', async () => {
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

  it('reports its pressed state as a toggle (WCAG 4.1.2)', () => {
    render(<IconButton icon={Eye} aria-label="Show password" pressed />);
    expect(screen.getByRole('button', { name: 'Show password' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('stays focusable, ignores clicks and says why when disabled (WCAG 4.1.2)', async () => {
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

  it('is reached with Tab and keeps the base focus outline, in its own colour on a toast (WCAG 2.4.7)', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<IconButton icon={X} aria-label="Close" />);
    await user.tab();
    const button = screen.getByRole('button', { name: 'Close' });
    expect(button).toHaveFocus();
    expect(button.className).not.toMatch(/outline-none|outline-0|outline-hidden/);
    rerender(<IconButton variant="toast" icon={X} aria-label="Close" />);
    expect(button.className).toContain('focus-visible:outline-toast-action-text');
  });

  it('keeps the danger icon at 3:1 on the page, a card and its hover fill, in both themes (WCAG 1.4.11)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      for (const surface of ['bg', 'surface', 'danger-subtle'] as const)
        expect(
          contrastRatio(color['danger-text'], color[surface]),
          `danger-text on ${surface} in ${mode}`,
        ).toBeGreaterThanOrEqual(3);
    }
  });

  it('paints the danger variant in the danger roles and keeps the base focus outline (WCAG 2.4.7)', async () => {
    const user = userEvent.setup();
    render(<IconButton variant="danger" icon={X} aria-label="Delete" />);
    await user.tab();
    const button = screen.getByRole('button', { name: 'Delete' });
    expect(button).toHaveFocus();
    expect(button.className.split(' ')).toEqual(
      expect.arrayContaining(['text-danger-text', 'not-data-inactive:hover:bg-danger-subtle']),
    );
    expect(button.className).not.toMatch(
      /outline-none|outline-0|outline-hidden|focus-visible:outline-/,
    );
  });

  it('closes the reason with Escape and keeps the focus on the button (WCAG 1.4.13)', async () => {
    const user = userEvent.setup();
    render(
      <IconButton icon={X} aria-label="Close" disabled disabledReason="Nothing to close yet" />,
    );
    await user.tab();
    expect(
      await screen.findByText('Nothing to close yet', { selector: '[data-side]' }),
    ).toBeVisible();
    await user.keyboard('{Escape}');
    expect(screen.queryByText('Nothing to close yet', { selector: '[data-side]' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
  });
});
