import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Popover } from '@/components/atoms/popover/popover';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { Menu } from '@/components/molecules/menu/menu';
import { Dialog } from '@/components/organisms/dialog/dialog';
import { InfoPopover } from '@/lib/info-popover';

interface Played {
  duration: number;
  element: Element;
  frames: Keyframe[];
}

/** jsdom animates nothing: this keeps what each copy was asked to play, and ends it when told. */
let played: Played[] = [];
let endAll: (() => void)[] = [];
const scrollTo = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTo');

const copies = () => [...document.querySelectorAll<HTMLElement>('body > [data-leaving]')];
const finish = () =>
  act(async () => {
    endAll.forEach((end) => end());
    await Promise.resolve();
  });

function motion(sheet: string, micro = sheet) {
  const root = document.documentElement.style;
  root.setProperty('--mk-motion-duration-sheet', sheet);
  root.setProperty('--mk-motion-duration-micro', micro);
  root.setProperty('--mk-motion-reduced-fade', '150ms');
  root.setProperty('--mk-motion-easing-standard', 'linear');
}

beforeEach(() => {
  played = [];
  endAll = [];
  motion('250ms', '150ms');
  Object.assign(Element.prototype, {
    animate(this: Element, frames: Keyframe[], { duration }: { duration: number }) {
      played.push({ duration, element: this, frames });
      return {
        cancel: () => {},
        finished: new Promise<void>((resolve) => endAll.push(resolve)),
      } as unknown as Animation;
    },
    getAnimations: () => [],
  });
});

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, 'animate');
  Reflect.deleteProperty(Element.prototype, 'getAnimations');
  if (scrollTo) Object.defineProperty(Element.prototype, 'scrollTo', scrollTo);
  else Reflect.deleteProperty(Element.prototype, 'scrollTo');
  document.documentElement.removeAttribute('style');
  for (const copy of copies()) copy.remove();
  vi.unstubAllGlobals();
});

function Plan({ onOpenChange }: { onOpenChange?: (open: boolean) => void }) {
  return (
    <>
      <Popover
        label="Week plan"
        onOpenChange={onOpenChange}
        trigger={<button type="button">This week</button>}
      >
        <input aria-label="Note" id="note" />
        <button type="button">Edit plan</button>
      </Popover>
      <button type="button">Elsewhere</button>
    </>
  );
}

const trigger = () => screen.getByRole('button', { name: 'This week' });

describe('a Popover that closes', () => {
  it('is gone at once: the state, onOpenChange and the focus do not wait for the way out (WCAG 2.4.3, 4.1.2)', async () => {
    const onOpenChange = vi.fn();
    render(<Plan onOpenChange={onOpenChange} />);
    await userEvent.click(trigger());
    expect(onOpenChange.mock.calls).toEqual([[true]]);
    await userEvent.keyboard('{Escape}');
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger()).toHaveFocus();
    expect(copies()).toHaveLength(1);
  });

  it('leaves an inert copy nobody presses, focuses or hears, which goes when it ends', async () => {
    render(<Plan />);
    await userEvent.click(trigger());
    await userEvent.type(screen.getByRole('textbox', { name: 'Note' }), 'Run');
    await userEvent.keyboard('{Escape}');
    const [copy] = copies();
    expect(copy?.inert).toBe(true);
    expect(copy?.firstElementChild).toHaveAttribute('aria-hidden', 'true');
    expect(copy?.querySelector('[role=dialog], [id], [name]')).toBeNull();
    // It still shows what the person typed.
    expect(copy?.querySelector('input')?.value).toBe('Run');
    expect(screen.queryByRole('textbox')).toBeNull();
    await finish();
    expect(copies()).toHaveLength(0);
  });

  it('goes up from its trigger when it opens above it, and back down', async () => {
    render(
      <Popover label="Up" side="top" avoidCollisions={false} trigger={<button type="button">Up</button>}>
        <button type="button">Inside</button>
      </Popover>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Up' }));
    expect(screen.getByRole('dialog')).toHaveClass('data-[side=top]:[--popover-from:var(--mk-space-2)]');
    await userEvent.keyboard('{Escape}');
    expect(played[0]?.frames[1]?.transform).toBe('translateY(calc(1 * var(--mk-space-2)))');
  });

  it('goes back to its trigger as it fades, over the time of a sheet', async () => {
    render(<Plan />);
    await userEvent.click(trigger());
    await userEvent.keyboard('{Escape}');
    expect(played.map(({ duration }) => duration)).toEqual([250, 250]);
    expect(played[0]?.frames[1]?.transform).toBe('translateY(calc(-1 * var(--mk-space-2)))');
    expect(played[1]?.element).toBe(copies()[0]?.firstElementChild);
    expect(played[1]?.frames[1]).toEqual({ opacity: 0 });
  });

  it('only fades under reduced motion (WCAG 2.3.3)', async () => {
    motion('0ms');
    render(<Plan />);
    await userEvent.click(trigger());
    await userEvent.keyboard('{Escape}');
    expect(played).toHaveLength(1);
    expect(played[0]?.duration).toBe(150);
    expect(played[0]?.frames.every((frame) => !('transform' in frame))).toBe(true);
  });

  it('lets the press outside reach what it lands on, and keeps the focus there', async () => {
    render(<Plan />);
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus();
  });

  it('takes the place of its copy when it opens again half way', async () => {
    render(<Plan />);
    await userEvent.click(trigger());
    await userEvent.keyboard('{Escape}');
    expect(copies()).toHaveLength(1);
    await userEvent.click(trigger());
    expect(copies()).toHaveLength(0);
    expect(screen.getAllByRole('dialog', { name: 'Week plan' })).toHaveLength(1);
    await finish();
    expect(screen.getByRole('dialog', { name: 'Week plan' })).toBeInTheDocument();
  });

  it('leaves no panel, copy or layer when it is unmounted, open or as it closes', async () => {
    const { unmount } = render(<Plan />);
    await userEvent.click(trigger());
    unmount();
    await finish();
    expect(copies()).toHaveLength(0);
    expect(document.querySelector('[data-floating-layer]')).toBeNull();

    function Leaves() {
      const [shown, setShown] = useState(true);
      return shown ? (
        <Popover label="Week plan" defaultOpen trigger={<button type="button">This week</button>}>
          <button type="button" onClick={() => setShown(false)}>
            Delete
          </button>
        </Popover>
      ) : null;
    }
    render(<Leaves />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await finish();
    expect(document.querySelector('[data-floating-layer], [data-leaving]')).toBeNull();
  });

  it('plays nothing while it is open, also in strict mode', async () => {
    render(
      <StrictMode>
        <Plan />
      </StrictMode>,
    );
    await userEvent.click(trigger());
    await userEvent.type(screen.getByRole('textbox', { name: 'Note' }), 'Run');
    expect(copies()).toHaveLength(0);
    expect(played).toHaveLength(0);
  });

  it('keeps the scroll of the copy where the person left it', async () => {
    const scrolled = vi.fn();
    Object.assign(Element.prototype, { scrollTo: scrolled });
    render(<Plan />);
    await userEvent.click(trigger());
    screen.getByRole('dialog').scrollTop = 40;
    await userEvent.keyboard('{Escape}');
    expect(scrolled).toHaveBeenCalledWith({ top: 40, left: 0, behavior: 'instant' });
  });

  it('leaves the explanation of an InfoPopover from the place it was in', async () => {
    render(<InfoPopover label="How it works" content="By days" />);
    const info = screen.getByRole('button', { name: 'How it works' });
    await userEvent.click(info);
    const wrapper = screen.getByRole('dialog').parentElement!;
    wrapper.style.transform = 'translate(48px, 12px)';
    await userEvent.keyboard('{Escape}');
    expect(info).toHaveFocus();
    expect((copies()[0]?.firstElementChild as HTMLElement).style.transform).toBe(
      'translate(48px, 12px)',
    );
  });

  it('runs the choice of a menu once and at once', async () => {
    const onSelect = vi.fn();
    render(
      <Menu
        label="Actions"
        items={[{ value: 'edit', label: 'Edit', onSelect }]}
        trigger={<button type="button">More</button>}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'More' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menuitem')).toBeNull();
    copies()[0]?.querySelector<HTMLElement>('button')?.click();
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('closes before the dialog around it with Escape', async () => {
    const onClose = vi.fn();
    render(
      <Dialog open title="Goal" closeLabel="Close" onClose={onClose}>
        <Plan />
      </Dialog>,
    );
    await userEvent.click(trigger());
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Week plan' })).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(trigger()).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  describe('on a phone', () => {
    beforeEach(() =>
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query.includes('max-width'),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      })),
    );

    it('goes on down from where the finger drops it, and its scrim takes no press', async () => {
      render(<Plan />);
      await userEvent.click(trigger());
      const handle = screen.getByRole('dialog').querySelector('[data-part="handle"]')!;
      fireEvent.pointerDown(handle, { clientY: 100, pointerId: 1 });
      fireEvent.pointerMove(handle, { clientY: 220, pointerId: 1 });
      fireEvent.pointerUp(handle, { clientY: 220, pointerId: 1 });
      expect(screen.queryByRole('dialog')).toBeNull();
      await waitFor(() => expect(trigger()).toHaveFocus());
      expect(played[0]?.frames).toEqual([
        { transform: 'translateY(120px)' },
        { transform: 'translateY(calc(120px + var(--mk-space-4)))' },
      ]);
      const [copy] = copies();
      expect(copy?.inert).toBe(true);
      // The scrim is drawn already, so it does not fade in again.
      expect(copy?.className).not.toContain('before:animate-');
    });

    it('starts from its place when it closes after a drag that kept it', async () => {
      render(<Plan />);
      await userEvent.click(trigger());
      const handle = screen.getByRole('dialog').querySelector('[data-part="handle"]')!;
      fireEvent.pointerDown(handle, { clientY: 100, pointerId: 1 });
      fireEvent.pointerMove(handle, { clientY: 120, pointerId: 1 });
      fireEvent.pointerUp(handle, { clientY: 120, pointerId: 1 });
      await userEvent.keyboard('{Escape}');
      expect(played[0]?.frames[1]?.transform).toBe('translateY(calc(0px + var(--mk-space-4)))');
    });
  });
});

describe('a Tooltip that closes', () => {
  const Two = () => (
    <>
      <Tooltip content="First">
        <button type="button">One</button>
      </Tooltip>
      <Tooltip content="Second">
        <button type="button">Two</button>
      </Tooltip>
    </>
  );
  const bubbles = () => document.querySelectorAll('[data-tooltip-content]');

  it('is gone at once and an inert copy fades over the micro time (WCAG 1.4.13)', async () => {
    render(<Two />);
    await userEvent.tab();
    expect(bubbles()).toHaveLength(1);
    await userEvent.keyboard('{Escape}');
    expect(bubbles()).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'One' })).toHaveFocus();
    expect(copies()).toHaveLength(1);
    expect(copies()[0]?.inert).toBe(true);
    expect(copies()[0]?.querySelector('[id], [role]')).toBeNull();
    expect(played.map(({ duration }) => duration)).toEqual([150]);
    await finish();
    expect(copies()).toHaveLength(0);
  });

  it('goes at once when another opens in the same moment', async () => {
    function Swap() {
      const [first, setFirst] = useState(true);
      return (
        <>
          <Tooltip content="First" open={first}>
            <button type="button" onClick={() => setFirst(false)}>
              One
            </button>
          </Tooltip>
          <Tooltip content="Second" open={!first}>
            <button type="button">Two</button>
          </Tooltip>
        </>
      );
    }
    render(<Swap />);
    fireEvent.click(screen.getByRole('button', { name: 'One' }));
    await act(async () => {});
    expect(bubbles()).toHaveLength(1);
    expect(copies()).toHaveLength(0);
  });

  it('never shows two bubbles when the pointer moves fast from one to the next', async () => {
    const user = userEvent.setup();
    render(<Two />);
    for (const name of ['One', 'Two', 'One', 'Two']) {
      await user.hover(screen.getByRole('button', { name }));
      await waitFor(() => expect(bubbles()).toHaveLength(1));
      expect(copies()).toHaveLength(0);
    }
  });
});
