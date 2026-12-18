import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Tooltip } from '@/components/atoms/tooltip';

describe('Tooltip', () => {
  it('renders on the server hidden, above its trigger by default', () => {
    const html = renderToStaticMarkup(
      <Tooltip content="Why">
        <button type="button">Save</button>
      </Tooltip>,
    );
    expect(html).toContain('role="tooltip"');
    expect(html).toContain('hidden=""');
    expect(html).toContain('data-side="top"');
    expect(html).toContain('bottom-full');
  });

  it('describes its trigger, keeping an existing description', () => {
    render(
      <Tooltip content="Fill in every field first">
        <button type="button" aria-describedby="hint">
          Save
        </button>
      </Tooltip>,
    );
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button.getAttribute('aria-describedby')?.split(' ')).toHaveLength(2);
    expect(button).toHaveAccessibleDescription(
      expect.stringContaining('Fill in every field first'),
    );
  });

  it('opens on focus and on hover, and closes with Escape and on blur', async () => {
    const user = userEvent.setup();
    render(
      <Tooltip content="Fill in every field first" side="bottom">
        <button type="button">Save</button>
      </Tooltip>,
    );
    const tooltip = screen.getByRole('tooltip', { hidden: true });
    expect(tooltip).not.toBeVisible();
    await user.tab();
    expect(tooltip).toBeVisible();
    await user.keyboard('{Escape}');
    expect(tooltip).not.toBeVisible();
    await user.hover(screen.getByRole('button'));
    expect(tooltip).toBeVisible();
    await user.hover(tooltip);
    expect(tooltip).toBeVisible();
    await user.unhover(screen.getByRole('button'));
    await user.tab();
    expect(tooltip).not.toBeVisible();
    expect(tooltip).toHaveAttribute('data-side', 'bottom');
  });

  describe('with the popover API', () => {
    afterEach(() => {
      vi.restoreAllMocks();
      Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
      Reflect.deleteProperty(HTMLElement.prototype, 'hidePopover');
    });

    it('shows the bubble in the top layer, next to its trigger', async () => {
      const show = vi.fn();
      const hide = vi.fn();
      Object.assign(HTMLElement.prototype, { showPopover: show, hidePopover: hide });
      const user = userEvent.setup();
      render(
        <Tooltip content="Fill in every field first">
          <button type="button">Save</button>
        </Tooltip>,
      );
      const tooltip = screen.getByRole('tooltip', { hidden: true });
      expect(tooltip).toHaveAttribute('popover', 'manual');
      await user.hover(screen.getByRole('button'));
      expect(show).toHaveBeenCalled();
      expect(tooltip.style.transform).toBe('translate(-50%, -100%)');
      window.dispatchEvent(new Event('resize'));
      await user.unhover(screen.getByRole('button'));
      expect(hide).toHaveBeenCalled();
    });

    it('places a bottom bubble below its trigger', async () => {
      Object.assign(HTMLElement.prototype, { showPopover: vi.fn(), hidePopover: vi.fn() });
      render(
        <Tooltip content="Why" side="bottom" defaultOpen>
          <button type="button">Save</button>
        </Tooltip>,
      );
      expect(screen.getByRole('tooltip', { hidden: true }).style.transform).toBe(
        'translateX(-50%)',
      );
    });

    it.each([
      ['left', 'translate(-100%, -50%)', 'pr-1'],
      ['right', 'translateY(-50%)', 'pl-1'],
    ] as const)('places a %s bubble beside its trigger', (side, transform, gap) => {
      Object.assign(HTMLElement.prototype, { showPopover: vi.fn(), hidePopover: vi.fn() });
      render(
        <Tooltip content="Why" side={side} defaultOpen>
          <button type="button">Save</button>
        </Tooltip>,
      );
      const tooltip = screen.getByRole('tooltip', { hidden: true });
      expect(tooltip.style.transform).toBe(transform);
      expect(tooltip).toHaveClass(gap);
    });
  });

  it.each([
    ['left', 'right-full'],
    ['right', 'left-full'],
  ] as const)('keeps a %s bubble beside its trigger without the popover API', (side, edge) => {
    render(
      <Tooltip content="Why" side={side} defaultOpen>
        <button type="button">Save</button>
      </Tooltip>,
    );
    expect(screen.getByRole('tooltip')).toHaveClass(edge, 'top-1/2');
  });

  it('leaves the description to the caller when describeChild is off', () => {
    render(
      <Tooltip content="Why" id="reason" describeChild={false} defaultOpen>
        <span>
          <input aria-label="Email" aria-describedby="reason" />
        </span>
      </Tooltip>,
    );
    expect(screen.getByRole('tooltip')).toHaveAttribute('id', 'reason');
    expect(screen.getByRole('textbox')).toHaveAccessibleDescription('Why');
  });
});
