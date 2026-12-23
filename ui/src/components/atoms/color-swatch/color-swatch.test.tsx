import * as RadioGroup from '@radix-ui/react-radio-group';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ColorSwatch, type ColorSwatchColor } from '@/components/atoms/color-swatch';

const palette: [ColorSwatchColor, string][] = [
  ['blue', 'Blue'],
  ['indigo', 'Indigo'],
  ['violet', 'Violet'],
  ['fuchsia', 'Fuchsia'],
  ['rose', 'Rose'],
  ['orange', 'Orange'],
  ['amber', 'Amber'],
  ['lime', 'Lime'],
  ['green', 'Green'],
  ['teal', 'Teal'],
  ['cyan', 'Cyan'],
  ['slate', 'Slate'],
];

function Picker({ defaultValue }: { defaultValue?: ColorSwatchColor }) {
  return (
    <RadioGroup.Root aria-label="Color" defaultValue={defaultValue}>
      {palette.map(([color, label]) => (
        <ColorSwatch key={color} color={color} label={label} />
      ))}
    </RadioGroup.Root>
  );
}

const disc = (element: HTMLElement) => element.querySelector<HTMLElement>('[data-part="disc"]');

describe('ColorSwatch', () => {
  it('is a radio named by its color, inside a named group, reporting its color (WCAG 1.3.1, 4.1.2)', () => {
    render(<Picker defaultValue="teal" />);
    expect(screen.getByRole('radiogroup', { name: 'Color' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(12);
    const teal = screen.getByRole('radio', { name: 'Teal' });
    expect(teal).toBeChecked();
    expect(teal).toHaveAttribute('value', 'teal');
    expect(screen.getByRole('radio', { name: 'Blue' })).not.toBeChecked();
  });

  it('keeps a 44 px round hit area around a 28 px disc (WCAG 2.5.8)', () => {
    render(<Picker />);
    const blue = screen.getByRole('radio', { name: 'Blue' });
    expect(blue.className).toContain('size-tap');
    expect(blue.className).toContain('rounded-full');
    expect(disc(blue)?.className).toContain('size-(--mk-size-color-swatch)');
  });

  it.each(palette)('paints %s with its own category token', (color, label) => {
    render(<Picker />);
    const swatch = screen.getByRole('radio', { name: label });
    expect(swatch).toHaveAttribute('data-color', color);
    expect(disc(swatch)?.className).toContain(`bg-category-${color}`);
    expect(disc(swatch)?.className).toContain(`group-data-[state=checked]:ring-category-${color}`);
    expect(disc(swatch)?.className).not.toContain('var(');
  });

  it('gives every color its own token, so no two swatches look alike', () => {
    render(<Picker />);
    const fills = screen
      .getAllByRole('radio')
      .map((swatch) => disc(swatch)?.className.match(/\bbg-category-[a-z]+/)?.[0]);
    expect(new Set(fills).size).toBe(palette.length);
  });

  it('requires a color and a label', () => {
    // @ts-expect-error The color is required.
    render(<ColorSwatch label="Blue" variant="static" />);
    // @ts-expect-error The name of the color is required.
    render(<ColorSwatch color="blue" variant="static" />);
  });

  it('shows a ring of its color and a decorative check once checked, not color alone (WCAG 1.4.1)', () => {
    render(<Picker defaultValue="rose" />);
    const rose = screen.getByRole('radio', { name: 'Rose' });
    for (const name of [
      'group-data-[state=checked]:ring-category-rose',
      'group-data-[state=checked]:ring-(length:--mk-border-width-strong)',
      'group-data-[state=checked]:ring-offset-(length:--mk-offset-selection)',
      'group-data-[state=checked]:ring-offset-surface',
    ])
      expect(disc(rose)?.className).toContain(name);
    const check = rose.querySelector('[data-part="check"] svg');
    expect(check).toHaveAttribute('aria-hidden', 'true');
    expect(rose).toHaveAttribute('data-state', 'checked');
    const blue = screen.getByRole('radio', { name: 'Blue' });
    expect(blue).toHaveAttribute('data-state', 'unchecked');
    expect(blue.querySelector('[data-part="check"]')).toBeNull();
  });

  it('keeps its color in forced colors and gives hover feedback', () => {
    render(<Picker />);
    const blue = screen.getByRole('radio', { name: 'Blue' });
    expect(blue.className).toContain('hover:bg-surface-sunken');
    expect(blue.className).toContain('transition-control');
    expect(disc(blue)?.className).toContain('forced-color-adjust-none');
  });

  it('selects with the arrow keys and the pointer, with one tab stop (WCAG 2.1.1)', async () => {
    render(
      <>
        <Picker defaultValue="blue" />
        <button type="button">After</button>
      </>,
    );
    await userEvent.tab();
    expect(screen.getByRole('radio', { name: 'Blue' })).toHaveFocus();
    // Radix moves focus after the keydown and selects while the key is still down, as in a browser.
    await userEvent.keyboard('{ArrowRight>}');
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Indigo' })).toHaveFocus());
    await userEvent.keyboard('{/ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Indigo' })).toBeChecked();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
    await userEvent.click(screen.getByRole('radio', { name: 'Slate' }));
    expect(screen.getByRole('radio', { name: 'Slate' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Indigo' })).not.toBeChecked();
  });

  it('keeps the base focus outline on the hit area it reaches with Tab (WCAG 2.4.7)', async () => {
    render(<Picker />);
    await userEvent.tab();
    const blue = screen.getByRole('radio', { name: 'Blue' });
    expect(blue).toHaveFocus();
    expect(blue.tagName).toBe('BUTTON');
    expect(blue.className).not.toMatch(/outline-none|outline-0|outline-hidden/);
  });

  it('checks the focused swatch with Space (WCAG 2.1.1)', async () => {
    render(<Picker />);
    await userEvent.tab();
    const blue = screen.getByRole('radio', { name: 'Blue' });
    expect(blue).toHaveFocus();
    await userEvent.keyboard(' ');
    expect(blue).toBeChecked();
  });

  it('shows a chosen color as a named image in the static variant, not a control (WCAG 1.1.1)', () => {
    render(<ColorSwatch color="green" label="Green" variant="static" />);
    const swatch = screen.getByRole('img', { name: 'Green' });
    expect(swatch.tagName).toBe('SPAN');
    expect(swatch).toHaveAttribute('data-color', 'green');
    expect(swatch.className).toContain('size-(--mk-size-color-swatch)');
    expect(swatch.className).toContain('bg-category-green');
    expect(swatch.className).not.toContain('ring-category-green');
    expect(swatch.className).toContain('forced-color-adjust-none');
    expect(screen.queryByRole('radio')).toBeNull();
    expect(swatch).not.toHaveAttribute('tabindex');
  });
});
