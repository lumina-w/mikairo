import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Tooltip } from '@/components/atoms/tooltip';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const bubble = () => document.querySelector<HTMLElement>('[data-side]');

describe('Tooltip', () => {
  it('renders on the server closed, with its description in the page', () => {
    const html = renderToStaticMarkup(
      <Tooltip content="Why">
        <button type="button">Save</button>
      </Tooltip>,
    );
    expect(html).toContain('data-state="closed"');
    expect(html).toContain('sr-only');
    expect(html).not.toContain('data-side');
  });

  it('describes its trigger, keeping an existing description (WCAG 4.1.2)', () => {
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

  it('opens on focus and on hover, and closes with Escape and on blur (WCAG 1.4.13, 2.1.1)', async () => {
    const user = userEvent.setup();
    render(
      <Tooltip content="Fill in every field first" side="bottom">
        <button type="button">Save</button>
      </Tooltip>,
    );
    expect(bubble()).toBeNull();
    await user.tab();
    expect(
      await screen.findByText('Fill in every field first', { selector: '[data-side]' }),
    ).toBeVisible();
    expect(bubble()).toHaveAttribute('data-side', 'bottom');
    await user.keyboard('{Escape}');
    expect(bubble()).toBeNull();
    await user.tab();
    expect(bubble()).toBeNull();
    await user.hover(screen.getByRole('button'));
    expect(
      await screen.findByText('Fill in every field first', { selector: '[data-side]' }),
    ).toBeVisible();
  });

  it('stays open while the pointer moves onto the bubble (WCAG 1.4.13)', async () => {
    const user = userEvent.setup();
    render(
      <Tooltip content="Fill in every field first">
        <button type="button">Save</button>
      </Tooltip>,
    );
    await user.hover(screen.getByRole('button'));
    const shown = await screen.findByText('Fill in every field first', { selector: '[data-side]' });
    await user.hover(shown);
    expect(bubble()).not.toBeNull();
  });

  it.each(['top', 'right', 'bottom', 'left'] as const)(
    'places the bubble on the %s side, hidden from assistive technology (WCAG 4.1.2)',
    (side) => {
      render(
        <Tooltip content="Why" side={side} defaultOpen>
          <button type="button">Save</button>
        </Tooltip>,
      );
      expect(bubble()).toHaveAttribute('data-side', side);
      expect(bubble()).toHaveAttribute('aria-hidden', 'true');
    },
  );

  it('stays open when controlled, even after another tooltip opens', () => {
    render(
      <>
        <Tooltip content="First" open>
          <button type="button">One</button>
        </Tooltip>
        <Tooltip content="Second" open>
          <button type="button">Two</button>
        </Tooltip>
      </>,
    );
    expect(document.querySelectorAll('[data-side]')).toHaveLength(2);
  });

  it('renders its bubble in a portal, outside the component, with the theme of its scope', () => {
    const { container } = render(
      <div data-theme="dark" className="overflow-hidden">
        <Tooltip content="Why" open>
          <button type="button">Save</button>
        </Tooltip>
      </div>,
    );
    const shown = document.querySelector('[data-tooltip-content]');
    expect(shown).toHaveTextContent('Why');
    expect(container).not.toContainElement(shown as HTMLElement);
    expect(shown).toHaveAttribute('data-theme', 'dark');
  });

  it('takes the theme the page has when it opens, also after a theme switch', async () => {
    render(
      <div data-theme="light" data-testid="scope">
        <Tooltip content="Why">
          <button type="button">Save</button>
        </Tooltip>
      </div>,
    );
    screen.getByTestId('scope').setAttribute('data-theme', 'dark');
    await userEvent.tab();
    expect(await screen.findByText('Why', { selector: '[data-tooltip-content]' })).toHaveAttribute(
      'data-theme',
      'dark',
    );
  });

  it('places its bubble in one document layer that scrolls with the page, so it never trails its trigger', () => {
    render(
      <>
        <Tooltip content="First" open>
          <button type="button">One</button>
        </Tooltip>
        <Tooltip content="Second" open>
          <button type="button">Two</button>
        </Tooltip>
      </>,
    );
    const layers = document.querySelectorAll<HTMLElement>('body > [data-tooltip-layer]');
    expect(layers).toHaveLength(1);
    const [layer] = layers as unknown as HTMLElement[];
    expect(layer?.style.position).toBe('absolute');
    expect(layer?.style.transform).toMatch(/^translateZ\(0(px)?\)$/);
    for (const shown of document.querySelectorAll('[data-tooltip-content]'))
      expect(layer).toContainElement(shown as HTMLElement);
  });

  it('keeps its side when collisions are off', () => {
    render(
      <Tooltip content="Why" side="left" open avoidCollisions={false}>
        <button type="button">Save</button>
      </Tooltip>,
    );
    expect(bubble()).toHaveAttribute('data-side', 'left');
  });

  it('leaves the description to the caller when describeChild is off', () => {
    render(
      <Tooltip content="Why" id="reason" describeChild={false}>
        <span>
          <input aria-label="Email" aria-describedby="reason" />
        </span>
      </Tooltip>,
    );
    expect(screen.getByRole('textbox')).toHaveAccessibleDescription('Why');
    expect(document.getElementById('reason')).toHaveClass('sr-only');
  });

  it('keeps the bubble text at 4.5:1 on the bubble, in light and dark (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const)
      expect(
        contrastRatio(tokens.color[mode]['toast-fg'], tokens.color[mode]['toast-bg']),
        `toast-fg on toast-bg in ${mode}`,
      ).toBeGreaterThanOrEqual(4.5);
  });

  it('draws a CanvasText border under forced colors, where the shadow disappears (WCAG 1.4.11)', () => {
    render(
      <Tooltip content="Why" open>
        <button type="button">Save</button>
      </Tooltip>,
    );
    expect(bubble()?.className.split(' ')).toEqual(
      expect.arrayContaining(['forced-colors:border', 'forced-colors:border-[CanvasText]']),
    );
  });
});
