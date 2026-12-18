import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Mail, Save } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/atoms/button';

describe('Button', () => {
  it('renders on the server as a type="button" with its label', () => {
    const html = renderToStaticMarkup(
      <Button variant="secondary" icon={Save}>
        Save
      </Button>,
    );
    expect(html).toContain('type="button"');
    expect(html).toContain('Save');
  });

  it('calls onClick with the pointer and the keyboard', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button icon={Save} onClick={onClick}>
        Save
      </Button>,
    );
    await user.click(screen.getByRole('button', { name: 'Save' }));
    screen.getByRole('button').focus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(3);
  });

  it('stays focusable, ignores clicks and says why when disabled', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button icon={Save} disabled disabledReason="Fill in every field first" onClick={onClick}>
        Save
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).not.toBeDisabled();
    expect(button).toHaveAccessibleDescription('Fill in every field first');
    await user.tab();
    expect(button).toHaveFocus();
    expect(
      await screen.findByText('Fill in every field first', { selector: '[data-side]' }),
    ).toBeVisible();
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('keeps the label, shows a spinner and disables itself while loading', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button loading loadingReason="Sending the link" icon={Mail} onClick={onClick}>
        Send link
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Send link' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveClass('opacity-(--mk-opacity-disabled)', 'cursor-progress');
    expect(button.querySelector('.animate-sync')).not.toBeNull();
    expect(button).toHaveAccessibleDescription('Sending the link');
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('keeps a 44 px hit area on the small size and fills the width when asked', () => {
    render(
      <>
        <Button icon={Save} size="sm">
          Small
        </Button>
        <Button icon={Save} fullWidth>
          Wide
        </Button>
      </>,
    );
    expect(screen.getByRole('button', { name: 'Small' }).className).toContain('before:h-tap');
    expect(screen.getByRole('button', { name: 'Wide' }).className).toContain('w-full');
  });

  it('leads with a decorative icon and shows a pointer', () => {
    render(<Button icon={Mail}>Send link</Button>);
    const button = screen.getByRole('button');
    expect(button.firstElementChild?.tagName.toLowerCase()).toBe('svg');
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(button.className).toContain('cursor-pointer');
  });

  it('never shows an icon on the ghost variants', () => {
    render(
      <>
        <Button variant="ghost">Cancel</Button>
        <Button variant="dangerGhost">Delete</Button>
        <Button variant="toast">Undo</Button>
      </>,
    );
    for (const button of screen.getAllByRole('button'))
      expect(button.querySelector('svg')).toBeNull();
  });

  it('paints the toast variant with the toast action roles and no fill at rest', () => {
    render(<Button variant="toast">Undo</Button>);
    const button = screen.getByRole('button', { name: 'Undo' });
    expect(button).toHaveClass('bg-transparent', 'text-toast-action-text');
    expect(button.className).toMatch(/hover:bg-toast-action-subtle/);
    expect(button.className).toMatch(/focus-visible:outline-toast-action-text/);
  });
});
