import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { StatusControl, type StatusControlStatus } from '@/components/atoms/status-control';

describe('StatusControl', () => {
  it('renders on the server as a 44 px round type="button" named by its label', () => {
    const html = renderToStaticMarkup(
      <StatusControl status="pending" label="Reading done" onClick={() => undefined} />,
    );
    expect(html).toContain('type="button"');
    expect(html).toContain('aria-label="Reading done"');
    expect(html).toContain('size-tap');
    expect(html).toContain('rounded-full');
  });

  it('calls onClick with the pointer, Enter and Space', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<StatusControl status="pending" label="Reading done" onClick={onClick} />);
    const button = screen.getByRole('button', { name: 'Reading done' });
    await user.click(button);
    button.focus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(3);
  });

  it('is reached with Tab and draws the shared focus outline', async () => {
    const user = userEvent.setup();
    render(<StatusControl status="pending" label="Reading done" onClick={() => undefined} />);
    await user.tab();
    const button = screen.getByRole('button', { name: 'Reading done' });
    expect(button).toHaveFocus();
    expect(button.className).toContain('focus-visible:outline-action');
    expect(button.className).toContain('focus-visible:outline-offset-(--mk-offset-focus)');
  });

  it('is a toggle with aria-pressed only when pressed is given', () => {
    const { rerender } = render(
      <StatusControl status="pending" label="Reading done" pressed={false} onClick={vi.fn()} />,
    );
    const button = screen.getByRole('button', { name: 'Reading done' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    rerender(<StatusControl status="min-met" label="Reading done" pressed onClick={vi.fn()} />);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    rerender(<StatusControl status="in-progress" label="Log 250 ml of Water" onClick={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Log 250 ml of Water' })).not.toHaveAttribute(
      'aria-pressed',
    );
  });

  it('is a static display with the img role and no focus stop without onClick', async () => {
    const user = userEvent.setup();
    render(<StatusControl status="missed" label="Reading: missed" pressed />);
    expect(screen.queryByRole('button')).toBeNull();
    const display = screen.getByRole('img', { name: 'Reading: missed' });
    expect(display.tagName).toBe('SPAN');
    expect(display).not.toHaveAttribute('aria-pressed');
    expect(display).not.toHaveAttribute('tabindex');
    await user.tab();
    expect(document.body).toHaveFocus();
  });

  it.each<[StatusControlStatus, string, string | null]>([
    [
      'pending',
      'border-(length:--mk-border-width-strong) border-border-control bg-transparent text-fg-subtle',
      null,
    ],
    [
      'in-progress',
      'border-(length:--mk-border-width-strong) border-action bg-transparent text-action-text',
      'lucide-plus',
    ],
    ['min-met', 'bg-success text-on-success', 'lucide-check'],
    ['goal-met', 'bg-achievement text-on-achievement', 'lucide-check-check'],
    ['missed', 'bg-surface-sunken text-fg-muted', 'lucide-minus'],
    ['protected', 'bg-reward-subtle text-reward-text', 'lucide-shield'],
  ])('paints the %s status with its roles and icon', (status, classes, icon) => {
    render(<StatusControl status={status} label="Reading" onClick={vi.fn()} />);
    const button = screen.getByRole('button', { name: 'Reading' });
    expect(button).toHaveAttribute('data-status', status);
    for (const name of classes.split(' ')) expect(button.className).toContain(name);
    const svg = button.querySelector('svg');
    if (icon === null) {
      expect(svg).toBeNull();
      return;
    }
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg?.getAttribute('class')).toContain(icon);
    expect(svg?.getAttribute('class')).toContain('size-(--mk-size-icon-status-control)');
  });

  it('changes only the open statuses under the pointer', () => {
    const { rerender } = render(<StatusControl status="pending" label="A" onClick={vi.fn()} />);
    const button = screen.getByRole('button', { name: 'A' });
    expect(button.className).toContain('hover:border-fg-subtle');
    rerender(<StatusControl status="in-progress" label="A" onClick={vi.fn()} />);
    expect(button.className).toContain('hover:bg-action-subtle');
    rerender(<StatusControl status="min-met" label="A" onClick={vi.fn()} />);
    expect(button.className).not.toContain('hover:');
  });

  it('plays the check pop only when celebrate is set', () => {
    const { rerender } = render(<StatusControl status="min-met" label="A" onClick={vi.fn()} />);
    const button = screen.getByRole('button', { name: 'A' });
    expect(button).not.toHaveClass('animate-check-pop');
    rerender(<StatusControl status="min-met" label="A" onClick={vi.fn()} celebrate />);
    expect(button).toHaveClass('animate-check-pop');
  });
});
