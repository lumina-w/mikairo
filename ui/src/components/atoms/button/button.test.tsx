import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Mail, Save } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/atoms/button';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

describe('Button', () => {
  it('renders on the server as a type="button" named by its label (WCAG 4.1.2)', () => {
    const html = renderToStaticMarkup(
      <Button variant="secondary" icon={Save}>
        Save
      </Button>,
    );
    expect(html).toContain('type="button"');
    expect(html).toContain('Save');
  });

  it('calls onClick with the pointer and the keyboard (WCAG 2.1.1)', async () => {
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

  it('stays focusable, ignores clicks and says why when disabled (WCAG 4.1.2)', async () => {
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

  it('keeps a 44 px hit area on the small size and fills the width when asked (WCAG 2.5.8)', () => {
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

  it('leads with a decorative icon, so its name is the label alone, and shows a pointer (WCAG 2.5.3)', () => {
    render(<Button icon={Mail}>Send link</Button>);
    const button = screen.getByRole('button');
    expect(button.firstElementChild?.tagName.toLowerCase()).toBe('svg');
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(button).toHaveAccessibleName('Send link');
    expect(button.className).toContain('cursor-pointer');
  });

  it('fills the soft variant with the subtle action color and leads it with its icon', () => {
    render(
      <Button variant="soft" icon={Mail}>
        Add email
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Add email' });
    expect(button).toHaveClass('bg-action-subtle', 'text-action-text');
    expect(button.querySelector('svg')).toBeInTheDocument();
  });

  it('ends with a decorative arrow when it opens a menu (WCAG 2.5.3)', () => {
    render(
      <Button variant="secondary" menu>
        2027
      </Button>,
    );
    const button = screen.getByRole('button', { name: '2027' });
    expect(button.querySelectorAll('svg')).toHaveLength(1);
    expect(button.lastElementChild?.tagName.toLowerCase()).toBe('svg');
    expect(button.lastElementChild).toHaveAttribute('aria-hidden', 'true');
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

  it('keeps every label at 4.5:1 on its fill, in both themes (WCAG 1.4.3)', () => {
    // [label, fill] of each variant; the transparent ones over the surfaces they sit on.
    const pairs = [
      ['on-action', 'action'],
      ['fg', 'surface'],
      ['action-text', 'surface'],
      ['action-text', 'action-subtle'],
      ['action-text', 'bg'],
      ['on-danger', 'danger-strong'],
      ['danger-text', 'surface'],
      ['danger-text', 'bg'],
      ['toast-action-text', 'toast-bg'],
    ] as const;
    for (const mode of ['light', 'dark'] as const)
      for (const [label, fill] of pairs)
        expect(
          contrastRatio(tokens.color[mode][label], tokens.color[mode][fill]),
          `${label} on ${fill} in ${mode}`,
        ).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps the focus outline on every variant, the toast one in its own colour (WCAG 2.4.7)', () => {
    render(
      <>
        <Button icon={Save}>Save</Button>
        <Button variant="toast">Undo</Button>
      </>,
    );
    for (const button of screen.getAllByRole('button'))
      expect(button.className).not.toMatch(/outline-none|outline-0/);
    expect(screen.getByRole('button', { name: 'Undo' }).className).toMatch(
      /focus-visible:outline-toast-action-text/,
    );
  });

  it('closes the reason with Escape and keeps it while focused (WCAG 1.4.13)', async () => {
    const user = userEvent.setup();
    render(
      <Button icon={Save} disabled disabledReason="Fill in every field first">
        Save
      </Button>,
    );
    await user.tab();
    const bubble = await screen.findByText('Fill in every field first', {
      selector: '[data-side]',
    });
    expect(bubble).toBeVisible();
    await user.keyboard('{Escape}');
    expect(screen.queryByText('Fill in every field first', { selector: '[data-side]' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
  });
});
