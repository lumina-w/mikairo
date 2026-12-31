import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

  describe('on a phone', () => {
    const onPhone = () =>
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query.includes('max-width'),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }));
    afterEach(() => vi.unstubAllGlobals());

    it('rises from the bottom edge at full width, whatever the width of its content', async () => {
      onPhone();
      render(
        <Popover
          label="Week plan"
          matchAnchorWidth
          className="w-72 p-1"
          trigger={<button type="button">This week</button>}
        >
          Plan
        </Popover>,
      );
      await userEvent.click(screen.getByRole('button', { name: 'This week' }));
      const panel = screen.getByRole('dialog', { name: 'Week plan' });
      expect(panel).toHaveClass('w-full', 'min-w-0', 'rounded-t-sheet', 'animate-sheet-in');
      expect(panel).not.toHaveClass('w-72');
      const layer = panel.closest<HTMLElement>('[data-floating-layer]');
      expect(layer?.style.position).toBe('fixed');
      expect(layer?.style.transform).toBe('none');
    });

    it('closes with a swipe down on its handle, with Escape or with a press outside, and a short drag keeps it (WCAG 2.1.1, 2.5.1, 2.5.7)', async () => {
      onPhone();
      renderPopover();
      const trigger = screen.getByRole('button', { name: 'This week' });
      const swipe = (distance: number) => {
        const handle = screen.getByRole('dialog').querySelector('[data-part="handle"]')!;
        fireEvent.pointerDown(handle, { clientY: 100, pointerId: 1 });
        fireEvent.pointerMove(handle, { clientY: 100 + distance, pointerId: 1 });
        fireEvent.pointerUp(handle, { clientY: 100 + distance, pointerId: 1 });
      };
      await userEvent.click(trigger);
      swipe(20);
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      swipe(120);
      expect(screen.queryByRole('dialog')).toBeNull();
      // Radix returns the focus on the next task.
      await waitFor(() => expect(trigger).toHaveFocus());
      await userEvent.click(trigger);
      await userEvent.keyboard('{Escape}');
      expect(screen.queryByRole('dialog')).toBeNull();
      await userEvent.click(trigger);
      await userEvent.click(document.querySelector('[data-radix-popper-content-wrapper]')!);
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('stays beside its trigger with collisions off, as in a docs preview', () => {
      onPhone();
      render(
        <Popover label="Week plan" open avoidCollisions={false} trigger={<button>Open</button>}>
          Plan
        </Popover>,
      );
      expect(screen.getByRole('dialog')).not.toHaveAttribute('data-sheet');
    });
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
