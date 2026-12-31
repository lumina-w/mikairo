import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { StatusControl, type StatusControlStatus } from '@/components/atoms/status-control';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

describe('StatusControl', () => {
  it('renders on the server as a 44 px round type="button" named by its label (WCAG 2.5.8, 4.1.2)', () => {
    const html = renderToStaticMarkup(
      <StatusControl status="pending" label="Reading done" onClick={() => undefined} />,
    );
    expect(html).toContain('type="button"');
    expect(html).toContain('aria-label="Reading done"');
    expect(html).toContain('size-tap');
    expect(html).toContain('rounded-full');
  });

  it('calls onClick with the pointer, Enter and Space (WCAG 2.1.1)', async () => {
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

  it('is reached with Tab and draws the shared focus outline (WCAG 2.4.7)', async () => {
    const user = userEvent.setup();
    render(<StatusControl status="pending" label="Reading done" onClick={() => undefined} />);
    await user.tab();
    const button = screen.getByRole('button', { name: 'Reading done' });
    expect(button).toHaveFocus();
    expect(button.className).toContain('focus-visible:outline-action');
    expect(button.className).toContain('focus-visible:outline-offset-(--mk-offset-focus)');
  });

  it('is a toggle with aria-pressed only when pressed is given (WCAG 4.1.2)', () => {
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

  it('is a static display with the img role and no focus stop without onClick (WCAG 1.1.1, 4.1.2)', async () => {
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
    ['missed', 'bg-danger-subtle text-danger-text', 'lucide-x'],
    ['over-limit', 'bg-danger-subtle text-danger-text', 'lucide-ban'],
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

  it('keeps every ring and fill at 3:1 and every soft icon at 4.5:1, in both themes (WCAG 1.4.11)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const c = tokens.color[mode];
      for (const role of ['border-control', 'action', 'success', 'achievement'] as const)
        expect(contrastRatio(c[role], c.surface), `${role} in ${mode}`).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(c['danger-text'], c['danger-subtle'])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c['reward-text'], c['reward-subtle'])).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('tells every status apart by its icon or its empty ring, not by colour alone (WCAG 1.4.1)', () => {
    const statuses: StatusControlStatus[] = [
      'pending',
      'in-progress',
      'min-met',
      'goal-met',
      'missed',
      'over-limit',
      'protected',
    ];
    const marks = statuses.map((status) => {
      const { container, unmount } = render(<StatusControl status={status} label={status} />);
      const icon = container.querySelector('svg')?.getAttribute('class') ?? 'empty ring';
      unmount();
      return (
        icon.split(' ').find((name) => name.startsWith('lucide-') && name !== 'lucide') ?? icon
      );
    });
    expect(new Set(marks).size).toBe(statuses.length);
  });

  it('draws a 24 px mark in the small size', () => {
    render(<StatusControl status="goal-met" label="Goal met" size="sm" />);
    expect(screen.getByRole('img', { name: 'Goal met' })).toHaveClass('size-6');
    expect(screen.getByRole('img', { name: 'Goal met' })).not.toHaveClass('size-tap');
  });
});
