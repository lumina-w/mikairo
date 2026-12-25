import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Popover } from '@/components/atoms/popover';

function renderPopover() {
  return render(
    <Popover label="Week plan" trigger={<button type="button">This week</button>}>
      <button type="button">Edit plan</button>
    </Popover>,
  );
}

describe('Popover', () => {
  it('opens on its trigger as a named dialog and moves the focus inside (WCAG 2.4.3, 4.1.2)', async () => {
    renderPopover();
    const trigger = screen.getByRole('button', { name: 'This week' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Week plan' })).toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Edit plan' })).toHaveFocus();
  });

  it.each(['{Enter}', ' '])('opens from the keyboard with %s (WCAG 2.1.1)', async (key) => {
    renderPopover();
    screen.getByRole('button', { name: 'This week' }).focus();
    await userEvent.keyboard(key);
    expect(screen.getByRole('dialog', { name: 'Week plan' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit plan' })).toHaveFocus();
  });

  it('closes with Escape and returns the focus to the trigger (WCAG 2.1.2, 2.4.3)', async () => {
    renderPopover();
    const trigger = screen.getByRole('button', { name: 'This week' });
    await userEvent.click(trigger);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('renders in a layer at the end of the body that scrolls with the page, with the theme of its scope', () => {
    const { container, unmount } = render(
      <div data-theme="dark" className="overflow-hidden">
        <Popover label="Week plan" defaultOpen trigger={<button type="button">This week</button>}>
          Plan
        </Popover>
      </div>,
    );
    const panel = screen.getByRole('dialog', { name: 'Week plan' });
    const layer = panel.closest<HTMLElement>('body > [data-floating-layer]');
    expect(container).not.toContainElement(panel);
    expect(layer?.style.position).toBe('absolute');
    expect(layer?.style.transform).toMatch(/^translateZ\(0(px)?\)$/);
    expect(panel).toHaveAttribute('data-theme', 'dark');
    unmount();
    expect(document.body).not.toContainElement(layer ?? null);
  });

  it('never hides the focus outline of its panel (WCAG 2.4.7)', () => {
    render(
      <Popover label="Week plan" defaultOpen trigger={<button type="button">This week</button>}>
        Plan
      </Popover>,
    );
    expect(screen.getByRole('dialog', { name: 'Week plan' }).className).not.toMatch(/outline-none/);
  });

  it('matches the anchor width at least, never past the room on screen', () => {
    render(
      <Popover
        label="Week plan"
        defaultOpen
        matchAnchorWidth
        trigger={<button type="button">This week</button>}
      >
        Plan
      </Popover>,
    );
    const panel = screen.getByRole('dialog', { name: 'Week plan' });
    expect(panel).toHaveClass(
      'w-max',
      'min-w-(--radix-popover-trigger-width)',
      'max-w-(--radix-popover-content-available-width)',
    );
    expect(panel).not.toHaveClass('min-w-max');
  });

  it('keeps its side when collisions are off', () => {
    render(
      <Popover
        label="Week plan"
        open
        side="bottom"
        avoidCollisions={false}
        trigger={<button type="button">This week</button>}
      >
        Plan
      </Popover>,
    );
    expect(screen.getByRole('dialog')).toHaveAttribute('data-side', 'bottom');
  });

  it('keeps Tab inside the panel, wrapping from its last control to its first (WCAG 2.1.2)', async () => {
    render(
      <Popover label="Week plan" trigger={<button type="button">This week</button>}>
        <button type="button">Edit plan</button>
        <button type="button">Share plan</button>
      </Popover>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'This week' }));
    expect(screen.getByRole('button', { name: 'Edit plan' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Share plan' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Edit plan' })).toHaveFocus();
  });

  it('tells the trigger it opens a dialog and which one (WCAG 4.1.2)', async () => {
    renderPopover();
    const trigger = screen.getByRole('button', { name: 'This week' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-controls', screen.getByRole('dialog').id);
  });

  it('draws a border line around the panel, which stays under forced colors (WCAG 1.4.11)', () => {
    render(
      <Popover label="Week plan" defaultOpen trigger={<button type="button">This week</button>}>
        Plan
      </Popover>,
    );
    expect(screen.getByRole('dialog', { name: 'Week plan' })).toHaveClass(
      'border',
      'border-border',
    );
  });
});
