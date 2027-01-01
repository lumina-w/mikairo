import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InfoPopover, shiftBeside } from '@/lib/info-popover';

const screenSize = { height: 720, width: 1280 };
const button = (top: number, left = 300) => ({ bottom: top + 44, left, right: left + 44, top });

afterEach(() => vi.restoreAllMocks());

describe('InfoPopover', () => {
  it('opens its explanation under one name, at the width it asks for (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    render(<InfoPopover label="How the week is worked out" content="By days" width="2xl" />);
    await user.click(screen.getByRole('button', { name: 'How the week is worked out' }));
    const panel = await screen.findByRole('dialog', { name: 'How the week is worked out' });
    expect(panel).toHaveTextContent('By days');
    expect(panel).toHaveClass('w-(--mk-size-popover-wide)');
  });

  it('takes the standard width and wraps long words without a width of its own', async () => {
    const user = userEvent.setup();
    render(<InfoPopover label="How it works" content="By days" />);
    await user.click(screen.getByRole('button', { name: 'How it works' }));
    expect(await screen.findByRole('dialog')).toHaveClass('w-(--mk-size-dialog-md)');
    expect(screen.getByText('By days')).toHaveClass('break-words');
  });

  it('gives the focus back to its button when it closes (WCAG 2.4.3)', async () => {
    const user = userEvent.setup();
    render(<InfoPopover label="How it works" content="By days" />);
    const info = screen.getByRole('button', { name: 'How it works' });
    await user.click(info);
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');
    expect(info).toHaveFocus();
  });
});

describe('InfoPopover that scrolls', () => {
  const open = async (content: ReactNode) => {
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(900);
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(500);
    const user = userEvent.setup();
    render(<InfoPopover label="How it works" content={content} />);
    await user.click(screen.getByRole('button', { name: 'How it works' }));
    await screen.findByRole('dialog');
  };

  it('takes the focus so the keyboard can scroll it (WCAG 2.1.1)', async () => {
    await open('By days');
    expect(await screen.findByRole('region', { name: 'How it works' })).toHaveAttribute(
      'tabindex',
      '0',
    );
  });

  it('leaves the focus to a control it holds', async () => {
    await open(<button type="button">Next</button>);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });
});

describe('shiftBeside', () => {
  it('leaves a panel that fits under or over its button where it is', () => {
    expect(shiftBeside(button(100), { height: 500, width: 640 }, screenSize)).toBeUndefined();
    expect(shiftBeside(button(600), { height: 500, width: 640 }, screenSize)).toBeUndefined();
  });

  it('puts a taller one after its button, whole on the screen', () => {
    const shift = shiftBeside(button(350), { height: 600, width: 640 }, screenSize);
    // 4 px after the button, and its end 8 px over the edge of the screen.
    expect(shift).toEqual({ left: 48, top: 720 - 8 - 600 - 4 - 350 });
  });

  it('puts it before the button, or against the edge, when it does not fit after it', () => {
    const panel = { height: 600, width: 640 };
    expect(shiftBeside(button(350, 1000), panel, screenSize)?.left).toBe(-644);
    expect(shiftBeside(button(350, 620), panel, screenSize)?.left).toBe(1280 - 8 - 640 - 620);
  });

  it('starts at the top of the screen when the panel is taller than it', () => {
    expect(shiftBeside(button(350), { height: 900, width: 640 }, screenSize)?.top).toBe(
      8 - 4 - 350,
    );
  });
});
